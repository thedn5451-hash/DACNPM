from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest.mock import patch
from django.contrib.auth.models import Group, User
from django.db import close_old_connections, connection, IntegrityError, transaction
from django.test import TestCase, TransactionTestCase
from rest_framework.exceptions import PermissionDenied
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken
from .models import Brand, Category, ProductModel, Product, CartItem, Order, OrderItem, ProductReview
from .commerce_services import cancel_order_and_restock, Conflict

CART = "/api/cart"
ORDERS = "/api/orders"
REVIEW = "/api/products/SKU-A/reviews"
FIELDS = {"receiver_name": "Nguyen Van A", "phone": "0912345678", "address": "TP HCM", "note": "", "payment_method": "COD"}


def fixtures():
    brand = Brand.objects.create(name="Test Brand")
    category = Category.objects.create(name="Test Category")
    model = ProductModel.objects.create(name="Laptop", brand=brand, category=category)
    a = Product.objects.create(model=model, sku="SKU-A", name="Laptop A", price=20000000, stock=5)
    b = Product.objects.create(model=model, sku="SKU-B", name="Laptop B", price=15000000, stock=3)
    c = Product.objects.create(model=model, sku="SKU-C", name="Laptop C", price=100, stock=0)
    group = Group.objects.get_or_create(name="Customer")[0]
    u = User.objects.create_user(username="uc02_a", password="Test-not-a-real-password_712!")
    v = User.objects.create_user(username="uc02_b")
    u.groups.add(group); v.groups.add(group)
    staff = User.objects.create_user(username="uc02_staff")
    staff.groups.add(Group.objects.get_or_create(name="Employee")[0])
    return a, b, c, u, v, staff


class CommerceTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.a, cls.b, cls.c, cls.u, cls.v, cls.staff = fixtures()

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(self.u)

    def add(self, sku="SKU-A", quantity=1):
        return self.client.post(CART + "/items", {"productId": sku, "quantity": quantity}, format="json")

    def checkout(self, **extra):
        return self.client.post(ORDERS, {**FIELDS, **extra}, format="json")

    def test_public_preview_price_and_duplicate_sku(self):
        client = APIClient()
        r = client.post(CART + "/preview", {"items": [{"productId": "SKU-A", "quantity": 1, "price": 1}, {"productId": "SKU-A", "quantity": 2}]}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["total_amount"], 60000000)
        self.assertEqual(r.json()["items"][0]["quantity"], 3)
        self.assertFalse(CartItem.objects.exists())

    def test_preview_rejects_missing_inactive_or_insufficient(self):
        self.b.is_active = False; self.b.save()
        for sku, qty, status in [("missing", 1, 404), ("SKU-A", 6, 400), ("SKU-B", 1, 400), ("SKU-C", 1, 400)]:
            r = APIClient().post(CART + "/preview", {"items": [{"productId": sku, "quantity": qty}]}, format="json")
            self.assertEqual(r.status_code, status, r.content)
            self.assertIn("message", r.json())

    def test_cart_requires_authentication_and_jwt_works(self):
        anon = APIClient()
        for path in (CART, ORDERS):
            self.assertEqual(anon.get(path).status_code, 401)
        self.assertEqual(anon.post(ORDERS, FIELDS, format="json").status_code, 401)
        token = RefreshToken.for_user(self.u).access_token
        anon.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        self.assertEqual(anon.get(CART).status_code, 200)

    def test_add_accumulates_and_rejects_overstock(self):
        self.assertEqual(self.add(quantity=2).status_code, 200)
        self.assertEqual(self.add(quantity=2).json()["total_quantity"], 4)
        r = self.add(quantity=2)
        self.assertEqual(r.status_code, 400)
        self.assertEqual(CartItem.objects.get(user=self.u, product=self.a).quantity, 4)
        self.assertEqual(CartItem.objects.count(), 1)
        self.a.refresh_from_db(); self.assertEqual(self.a.stock, 5)

    def test_invalid_quantity_no_mutation(self):
        for qty in [0, -1, 1.5, True, "x", None, 2147483648]:
            self.assertEqual(self.add(quantity=qty).status_code, 400)
        self.assertFalse(CartItem.objects.exists())

    def test_update_remove_and_clear_owned_cart(self):
        CartItem.objects.create(user=self.v, product=self.a, quantity=1)
        self.add(); self.add("SKU-B")
        self.assertEqual(self.client.put(CART + "/items/SKU-A", {"quantity": 3}, format="json").json()["total_quantity"], 4)
        self.assertEqual(self.client.put(CART + "/items/SKU-A", {"quantity": 0}, format="json").status_code, 200)
        self.assertEqual(self.client.delete(CART + "/items/SKU-A").status_code, 404)
        self.assertEqual(self.client.delete(CART).json()["items"], [])
        self.assertEqual(CartItem.objects.filter(user=self.v).count(), 1)

    def test_cart_read_shows_stale_stock_and_disabled_product(self):
        self.add(quantity=2)
        Product.objects.filter(pk=self.a.pk).update(stock=1)
        self.assertEqual(self.client.get(CART).json()["items"][0]["available_quantity"], 1)
        self.a.model.brand.is_active = False; self.a.model.brand.save()
        self.assertEqual(self.client.get(CART).json()["items"][0]["available_quantity"], 0)
        self.assertEqual(self.client.delete(CART + "/items/SKU-A").status_code, 200)

    def test_merge_caps_quantity_and_skips_unavailable(self):
        self.add(quantity=4)
        r = self.client.post(CART + "/merge", {"items": [{"productId": "SKU-A", "quantity": 3}, {"productId": "SKU-B", "quantity": 1}, {"productId": "SKU-C", "quantity": 1}, {"productId": "missing", "quantity": 1}]}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["total_quantity"], 6)
        self.assertEqual(len(r.json()["warnings"]), 3)
        self.assertEqual(CartItem.objects.get(user=self.u, product=self.a).quantity, 5)

    def test_bad_merge_is_atomic(self):
        self.add()
        r = self.client.post(CART + "/merge", {"items": [{"productId": "SKU-A", "quantity": 2}, {"productId": "SKU-B", "quantity": -1}]}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(CartItem.objects.get(user=self.u, product=self.a).quantity, 1)
        self.assertEqual(CartItem.objects.count(), 1)

    def test_checkout_empty_invalid_phone_and_non_cod(self):
        self.assertEqual(self.checkout().status_code, 400)
        self.add()
        for extra in [{"phone": "123"}, {"receiver_name": " "}, {"address": ""}, {"payment_method": "PAYOS"}]:
            self.assertEqual(self.checkout(**extra).status_code, 400)
        self.assertFalse(Order.objects.exists())
        self.assertEqual(CartItem.objects.count(), 1)

    def test_checkout_snapshot_stock_and_server_total(self):
        self.add(quantity=2); self.add("SKU-B")
        r = self.checkout(total_amount=1, user_id=self.v.pk, status="completed", payment_status="paid")
        self.assertEqual(r.status_code, 201, r.content)
        order = Order.objects.get(pk=r.json()["order_id"])
        self.assertEqual(order.user, self.u); self.assertEqual(order.total_amount, 55000000)
        self.assertEqual(order.status, "pending"); self.assertEqual(order.payment_status, "unpaid")
        self.assertEqual(order.items.count(), 2); self.assertFalse(CartItem.objects.filter(user=self.u).exists())
        self.a.refresh_from_db(); self.b.refresh_from_db()
        self.assertEqual((self.a.stock, self.b.stock), (3, 2))
        Product.objects.filter(pk=self.a.pk).update(name="Changed", price=1, sku="NEW-SKU")
        detail = self.client.get(f"{ORDERS}/{order.pk}").json()
        self.assertEqual(detail["total_amount"], 55000000)
        line = next(i for i in detail["items"] if i["product_id"] == "SKU-A")
        self.assertEqual((line["product_name"], line["unit_price"], line["subtotal"]), ("Laptop A", 20000000, 40000000))
        self.assertEqual(self.checkout().status_code, 400)

    def test_stock_conflict_preserves_cart_and_other_stock(self):
        self.add(quantity=2); self.add("SKU-B", 2)
        Product.objects.filter(pk=self.b.pk).update(stock=1)
        r = self.checkout(); self.assertEqual(r.status_code, 409, r.content)
        self.a.refresh_from_db(); self.b.refresh_from_db()
        self.assertEqual((self.a.stock, self.b.stock), (5, 1))
        self.assertEqual(CartItem.objects.count(), 2); self.assertFalse(Order.objects.exists())

    def test_expected_items_prevents_price_or_cart_race(self):
        self.add()
        expected = [{"productId": "SKU-A", "quantity": 1, "unit_price": 20000000}]
        Product.objects.filter(pk=self.a.pk).update(price=21000000)
        self.assertEqual(self.checkout(expected_items=expected).status_code, 409)
        self.assertFalse(Order.objects.exists()); self.assertEqual(CartItem.objects.count(), 1)
        expected[0]["unit_price"] = 21000000
        self.assertEqual(self.checkout(expected_items=expected).status_code, 201)

    def test_failure_after_stock_update_rolls_back(self):
        self.add()
        with patch("accounts.commerce_services.OrderItem.objects.create", side_effect=RuntimeError("simulated failure")):
            with self.assertLogs("accounts.commerce_views", level="ERROR"):
                r = self.checkout()
        self.assertEqual(r.status_code, 500)
        self.assertFalse(Order.objects.exists()); self.assertFalse(OrderItem.objects.exists())
        self.a.refresh_from_db(); self.assertEqual(self.a.stock, 5)
        self.assertEqual(CartItem.objects.count(), 1)

    def test_order_history_and_detail_are_private(self):
        self.add(); first = self.checkout().json()["order_id"]
        self.add(); second = self.checkout().json()["order_id"]
        self.client.force_authenticate(self.v)
        self.add(); other = self.checkout().json()["order_id"]
        self.assertEqual(self.client.get(f"{ORDERS}/{first}").status_code, 404)
        self.assertEqual(self.client.get(ORDERS).json()["count"], 1)
        self.client.force_authenticate(self.u)
        self.assertEqual([x["id"] for x in self.client.get(ORDERS).json()["results"]], [second, first])
        self.assertEqual(self.client.get(f"{ORDERS}/{other}").status_code, 404)
        self.assertEqual(self.client.delete(f"{ORDERS}/{first}").status_code, 405)

    def test_cancel_restocks_once_staff_only(self):
        self.add(quantity=2); order_id = self.checkout().json()["order_id"]
        with self.assertRaises(PermissionDenied): cancel_order_and_restock(self.u, order_id)
        cancel_order_and_restock(self.staff, order_id)
        self.a.refresh_from_db(); self.assertEqual(self.a.stock, 5)
        self.assertEqual(Order.objects.get(pk=order_id).status, "cancelled")
        with self.assertRaises(Conflict): cancel_order_and_restock(self.staff, order_id)
        self.a.refresh_from_db(); self.assertEqual(self.a.stock, 5)

    def test_cancel_shipping_or_paid_is_rejected(self):
        self.add(); order_id = self.checkout().json()["order_id"]
        for fields in [{"status": "shipping"}, {"status": "pending", "payment_status": "paid"}]:
            Order.objects.filter(pk=order_id).update(**fields)
            with self.assertRaises(Conflict): cancel_order_and_restock(self.staff, order_id)
        self.a.refresh_from_db(); self.assertEqual(self.a.stock, 4)

    def test_review_pending_and_duplicate(self):
        r = self.client.post(REVIEW, {"rating": 5, "comment": "Good", "status": "Approved", "customer_id": self.v.pk}, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        review = ProductReview.objects.get(); self.assertEqual(review.status, "Pending"); self.assertEqual(review.customer, self.u)
        self.assertEqual(self.client.post(REVIEW, {"rating": 4}, format="json").status_code, 409)
        data = APIClient().get(REVIEW).json(); self.assertEqual(data["count"], 0); self.assertIsNone(data["average_rating"])

    def test_review_public_only_approved_and_average(self):
        ProductReview.objects.create(customer=self.u, product=self.a, rating=5, status="Approved", comment="Approved")
        ProductReview.objects.create(customer=self.v, product=self.a, rating=1, status="Rejected", comment="Hidden")
        data = APIClient().get(REVIEW).json()
        self.assertEqual((data["count"], data["average_rating"]), (1, 5))
        self.assertEqual(data["results"][0]["comment"], "Approved")
        self.assertNotIn("customer", data["results"][0])

    def test_review_permissions_validation_and_inactive(self):
        self.assertEqual(APIClient().post(REVIEW, {"rating": 5}, format="json").status_code, 401)
        for rating in [0, 6, True, 2.5]: self.assertEqual(self.client.post(REVIEW, {"rating": rating}, format="json").status_code, 400)
        self.client.force_authenticate(self.staff)
        self.assertEqual(self.client.post(REVIEW, {"rating": 5}, format="json").status_code, 403)
        Product.objects.filter(pk=self.a.pk).update(is_active=False)
        self.assertEqual(APIClient().get(REVIEW).status_code, 404)

    def test_database_constraints(self):
        CartItem.objects.create(user=self.u, product=self.a, quantity=1)
        with self.assertRaises(IntegrityError), transaction.atomic():
            CartItem.objects.create(user=self.u, product=self.a, quantity=2)
        with self.assertRaises(IntegrityError), transaction.atomic():
            ProductReview.objects.create(customer=self.u, product=self.a, rating=6)


class ConcurrentCheckoutTests(TransactionTestCase):
    def test_two_customers_last_item(self):
        a, _, _, u, v, _ = fixtures()
        Product.objects.filter(pk=a.pk).update(stock=1)
        for user in (u, v): CartItem.objects.create(user=user, product=a, quantity=1)
        barrier = Barrier(2)

        def buy(user):
            close_old_connections()
            try:
                client = APIClient(); client.force_authenticate(user)
                barrier.wait(timeout=10)
                return client.post(ORDERS, FIELDS, format="json").status_code
            finally:
                connection.close()

        with ThreadPoolExecutor(max_workers=2) as pool:
            statuses = list(pool.map(buy, [u, v]))
        self.assertEqual(sorted(statuses), [201, 409], statuses)
        a.refresh_from_db(); self.assertEqual(a.stock, 0)
        self.assertEqual(Order.objects.count(), 1)
        self.assertEqual(CartItem.objects.count(), 1)
