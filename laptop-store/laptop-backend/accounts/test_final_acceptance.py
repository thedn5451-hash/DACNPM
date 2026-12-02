import io
from django.contrib.auth.models import User
from django.core.cache import cache
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase
from rest_framework.test import APIClient
from .models import Brand, Category, ProductModel, Product, InventoryStock, InventoryTransaction


class AuthSecurityTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.password = "Strong-Passw0rd-72!"
        self.a = User.objects.create_user(username="alice", password=self.password)
        self.b = User.objects.create_user(username="bob", password=self.password)
        self.client = APIClient()

    def login(self, name="alice", password=None):
        response = APIClient().post("/api/accounts/token/", {"username": name, "password": password or self.password}, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        return response.data

    def auth(self, tokens):
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + tokens["access"])

    def refresh(self, tokens):
        return APIClient().post("/api/accounts/token/refresh/", {"refresh": tokens["refresh"]}, format="json")

    def test_register_validates_password_and_does_not_accept_privileges(self):
        path = "/api/accounts/register/"
        weak = self.client.post(path, {"username":"newcustomer", "password":"12345678"}, format="json")
        self.assertEqual(weak.status_code, 400)
        good = self.client.post(path, {"username":"newcustomer", "password":"  Secure-R4ndom-!77  ", "is_superuser":True}, format="json")
        self.assertEqual(good.status_code, 201, good.data)
        user = User.objects.get(username="newcustomer")
        self.assertFalse(user.is_superuser)
        self.assertTrue(user.check_password("  Secure-R4ndom-!77  "))
        self.assertTrue(user.groups.filter(name="Customer").exists())
        self.login("newcustomer", "  Secure-R4ndom-!77  ")

    def test_password_change_revokes_old_access_and_refresh(self):
        tokens = self.login(); self.auth(tokens)
        new = "New-Secure-Pass-83!"
        r = self.client.post("/api/accounts/change-password/", {"old_password":self.password, "new_password":new}, format="json")
        self.assertEqual(r.status_code, 200, r.data)
        self.assertEqual(self.client.get("/api/accounts/profile/").status_code, 401)
        self.assertEqual(self.refresh(tokens).status_code, 401)
        self.auth(self.login(password=new))
        self.assertEqual(self.client.get("/api/accounts/profile/").status_code, 200)

    def test_refresh_rejects_deactivated_account(self):
        tokens = self.login(); self.a.is_active = False; self.a.save(update_fields=["is_active"])
        self.assertEqual(self.refresh(tokens).status_code, 401)

    def test_logout_cannot_blacklist_another_users_token(self):
        own, other = self.login(), self.login("bob"); self.auth(own)
        url = "/api/accounts/logout/"
        self.assertEqual(self.client.post(url, {"refresh":other["refresh"]}, format="json").status_code, 403)
        self.assertEqual(self.refresh(other).status_code, 200)
        self.assertEqual(self.client.post(url, {"refresh":own["refresh"]}, format="json").status_code, 200)
        self.assertEqual(self.refresh(own).status_code, 401)

    def test_malformed_payloads(self):
        self.auth(self.login())
        for path in ("login/", "change-password/", "logout/"):
            self.assertEqual(self.client.post("/api/accounts/"+path, [], format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/accounts/change-password/", {"old_password":1, "new_password":[]}, format="json").status_code, 400)

    def test_login_throttle_and_untrusted_forwarded_header(self):
        # Missing fields are cheap; the request still counts toward the throttle.
        for i in range(30):
            self.assertEqual(self.client.post("/api/accounts/token/", {}, format="json", HTTP_X_FORWARDED_FOR=f"192.0.2.{i+1}").status_code, 400)
        self.assertEqual(self.client.post("/api/accounts/token/", {}, format="json", HTTP_X_FORWARDED_FOR="192.0.2.99").status_code, 429)

    def test_cors_only_allows_configured_origins(self):
        for origin, allowed in [("http://localhost:5173", True), ("https://untrusted.example", False)]:
            response = self.client.get("/api/products/", HTTP_ORIGIN=origin)
            self.assertEqual(response.has_header("Access-Control-Allow-Origin"), allowed)


class AuditTests(TestCase):
    def setUp(self):
        model = ProductModel.objects.create(name="Audit model", brand=Brand.objects.create(name="Audit brand"), category=Category.objects.create(name="Audit category"))
        self.product = Product.objects.create(model=model, sku="AUDIT-1", name="Audit", price=1000, stock=2)
        InventoryStock.objects.create(product=self.product, quantity_on_hand=2)
        InventoryTransaction.objects.create(product=self.product, kind="Opening", on_hand_delta=2, reserved_delta=0, on_hand_after=2, reserved_after=0, reason="Test")

    def test_audit_valid_and_read_only(self):
        before = list(InventoryStock.objects.values())
        result = io.StringIO(); call_command("audit_laptopstore", stdout=result)
        self.assertIn("0 errors, 0 warnings", result.getvalue())
        self.assertEqual(before, list(InventoryStock.objects.values()))

    def test_audit_detects_mismatch_without_fixing(self):
        Product.objects.filter(pk=self.product.pk).update(stock=1)
        result = io.StringIO()
        with self.assertRaises(CommandError): call_command("audit_laptopstore", stdout=result)
        self.assertIn("stock != on_hand - reserved", result.getvalue())
        self.product.refresh_from_db(); self.assertEqual(self.product.stock, 1)


class IntegratedAcceptanceTest(TestCase):
    """One cross-module flow with real JWT authentication and isolated test database."""
    def test_receive_discount_checkout_ship_fulfill_report(self):
        from datetime import timedelta
        from django.utils import timezone
        from .models import Order, ProductSerial, OrderAllocation
        cache.clear(); self.addCleanup(cache.clear)
        password = "Fixture-Only-Pass-927!"
        admin = User.objects.create_superuser(username="flow-admin", password=password)
        staff = APIClient(); customer = APIClient()
        def post(client, path, payload, expected=200):
            r = client.post(path, payload, format="json")
            self.assertEqual(r.status_code, expected, r.data)
            return r.data
        def login(client, username):
            tokens = post(client, "/api/accounts/token/", {"username":username,"password":password})
            client.credentials(HTTP_AUTHORIZATION="Bearer "+tokens["access"])
        login(staff, admin.username)
        post(customer, "/api/accounts/register/", {"username":"flow-customer","password":password}, 201)
        login(customer, "flow-customer")
        base = "/api/accounts/admin/"
        brand = post(staff, base+"brands/", {"name":"Flow brand","is_active":True}, 201)
        category = post(staff, base+"categories/", {"name":"Flow category","is_active":True}, 201)
        model = post(staff, base+"product-models/", {"name":"Flow model","brand":brand["id"],"category":category["id"],"is_active":True}, 201)
        product = post(staff, base+"products/", {"model":model["id"],"sku":"FLOW-1","name":"Flow laptop","price":1000,"stock":0,"is_active":True,"ram_gb":16}, 201)
        vendor = post(staff, base+"suppliers/", {"name":"Flow supplier"}, 201)
        receipt = post(staff, base+"purchase-receipts/", {"receipt_code":"FLOW-PN1","supplier":vendor["id"],"details":[{"product":product["id"],"quantity":2,"unit_cost":600,"serials":["FLOW-S1","FLOW-S2"]}]}, 201)
        post(staff, base+f'purchase-receipts/{receipt["id"]}/confirm/', {"expected_updated_at":receipt["updated_at"]})
        now = timezone.now()
        promotion = post(staff, base+"promotions/", {"name":"Flow promotion","starts_at":(now-timedelta(days=1)).isoformat(),"ends_at":(now+timedelta(days=1)).isoformat(),"is_active":True}, 201)
        post(staff, base+"coupons/", {"promotion":promotion["id"],"code":"FLOW10","kind":"percent","value":10,"is_active":True}, 201)
        self.assertEqual(customer.get("/api/products/FLOW-1/").status_code,200)
        post(customer, "/api/cart/items", {"productId":"FLOW-1","quantity":1})
        quote = post(customer, "/api/cart/quote", {"coupon_code":"FLOW10"})
        self.assertEqual(quote["total_amount"],900)
        fields = {"receiver_name":"Test buyer","phone":"0912345678","address":"Test address","payment_method":"COD","coupon_code":"FLOW10","expected_total":900,"checkout_key":"flow-acceptance-unique-key","expected_items":[{"productId":"FLOW-1","quantity":1,"unit_price":1000}]}
        order = post(customer, "/api/orders", fields, 201)["order_id"]
        self.assertEqual(post(customer, "/api/orders", fields, 201)["order_id"],order)
        self.assertEqual(Order.objects.count(),1)
        for action, payload in [("confirm",{}),("ship",{"serials":["FLOW-S1"]}),("paid",{}),("complete",{})]:
            post(staff, base+f"orders/{order}/{action}/", payload)
        post(staff, base+f"orders/{order}/complete/", {}, 409)
        self.assertEqual(ProductSerial.objects.get(serial_number="FLOW-S1").status,"Sold")
        self.assertEqual(OrderAllocation.objects.count(),1)
        s = InventoryStock.objects.get(product_id=product["id"])
        self.assertEqual((s.quantity_on_hand,s.reserved_quantity,s.product.stock),(1,0,1))
        self.assertEqual(customer.get("/api/orders/"+order).data["total_amount"],900)
        self.assertEqual(customer.get(base+"reports/sales/").status_code,403)
        self.assertEqual(staff.get(base+"reports/sales/").status_code,200)
        csv = staff.get(base+"reports/sales/?export=csv")
        self.assertEqual(csv.status_code,200)
        self.assertIn(b"900",csv.content)
        self.assertEqual(staff.get(base+f"orders/{order}/invoice/").status_code,200)
        output = io.StringIO(); call_command("audit_laptopstore",stdout=output)
        self.assertIn("0 errors, 0 warnings",output.getvalue())
