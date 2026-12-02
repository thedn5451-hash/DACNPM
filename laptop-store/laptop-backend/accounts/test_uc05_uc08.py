from datetime import timedelta
from decimal import Decimal
from unittest.mock import patch
from django.contrib.auth.models import Group, User
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from .models import (Brand, Category, ProductModel, Product, Supplier, PurchaseReceipt, InventoryStock,
                     InventoryBatch, InventoryTransaction, ProductSerial, PricePolicy, PriceAlert, PriceHistory, Order)
from .commerce_services import cancel_order_and_restock
from .rbac import permission_rows

BASE = "/api/accounts/admin/"


class WarehouseTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(username="warehouse-admin")
        cls.customer = User.objects.create_user(username="warehouse-customer")
        cls.customer.groups.add(Group.objects.get(name="Customer"))
        cls.reader = User.objects.create_user(username="warehouse-reader")
        role = Group.objects.create(name="Staff: StockReader")
        role.permissions.add(permission_rows()["inventory.read"])
        cls.reader.groups.add(role)
        cls.pricer = User.objects.create_user(username="warehouse-pricer")
        role = Group.objects.create(name="Staff: Pricer")
        role.permissions.add(permission_rows()["pricing.write"])
        cls.pricer.groups.add(role)
        brand = Brand.objects.create(name="Warehouse brand")
        cls.category = Category.objects.create(name="Warehouse category")
        model = ProductModel.objects.create(name="Warehouse model", brand=brand, category=cls.category)
        cls.p = Product.objects.create(model=model, sku="W-001", name="W laptop", price=1000, stock=3)
        cls.supplier = Supplier.objects.create(name="Vendor")

    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(self.admin)

    def draft(self, code="R1", serials=None, quantity=2, cost=900):
        return {"receipt_code":code,"supplier":self.supplier.pk,"note":"Test", "details":[{"product":self.p.pk,"quantity":quantity,"unit_cost":cost,"serials":serials or []}]}

    def post(self, endpoint, payload):
        return self.client.post(BASE+endpoint,payload,format="json")

    def receive(self, **kwargs):
        response = self.post("purchase-receipts/",self.draft(**kwargs))
        self.assertEqual(response.status_code,201,response.data)
        rid = response.data["id"]
        response = self.post(f"purchase-receipts/{rid}/confirm/",{"expected_updated_at":response.data["updated_at"]})
        self.assertEqual(response.status_code,200,response.data)
        return rid

    def policy(self, margin=20, discount=30, enabled=True, category=None):
        return PricePolicy.objects.create(name="Policy", category=category, min_margin=margin, max_discount=discount, slow_moving_days=30, auto_enabled=enabled)

    def test_supplier_crud_and_protected_delete(self):
        r=self.post("suppliers/",{"name":"Other"}); self.assertEqual(r.status_code,201,r.data)
        self.assertEqual(self.client.patch(BASE+f"suppliers/{r.data['id']}/",{"phone":"0900000000"},format="json").status_code,200)
        self.assertEqual(self.client.delete(BASE+f"suppliers/{r.data['id']}/").status_code,204)
        self.receive()
        self.assertEqual(self.client.delete(BASE+f"suppliers/{self.supplier.pk}/").status_code,409)

    def test_draft_replace_version_cancel_and_no_stock_change(self):
        r=self.post("purchase-receipts/",self.draft()); self.assertEqual(r.status_code,201,r.data)
        rid,version=r.data["id"],r.data["updated_at"]
        body={**self.draft(quantity=3),"expected_updated_at":version}
        updated=self.client.patch(BASE+f"purchase-receipts/{rid}/",body,format="json")
        self.assertEqual(updated.status_code,200,updated.data); self.assertEqual(updated.data["details"][0]["quantity"],3)
        self.assertEqual(self.post(f"purchase-receipts/{rid}/confirm/",{"expected_updated_at":version}).status_code,409)
        self.assertEqual(self.post(f"purchase-receipts/{rid}/cancel/",{"expected_updated_at":updated.data["updated_at"]}).status_code,200)
        self.assertEqual(self.post(f"purchase-receipts/{rid}/confirm/",{}).status_code,409)
        self.p.refresh_from_db(); self.assertEqual(self.p.stock,3); self.assertFalse(InventoryBatch.objects.exists())

    def test_confirm_creates_one_batch_and_stock_and_serials_once(self):
        rid=self.receive(serials=["abc","def"])
        self.assertEqual(self.post(f"purchase-receipts/{rid}/confirm/",{}).status_code,409)
        self.assertEqual(self.post(f"purchase-receipts/{rid}/cancel/",{}).status_code,409)
        self.p.refresh_from_db(); row=InventoryStock.objects.get(product=self.p)
        self.assertEqual((self.p.stock,row.quantity_on_hand,row.reserved_quantity),(5,5,0))
        batch=InventoryBatch.objects.get(); self.assertEqual(batch.detail.product,self.p); self.assertEqual(batch.remaining_quantity,2)
        self.assertEqual(set(batch.serials.values_list("serial_number",flat=True)),{"ABC","DEF"})
        self.assertEqual(InventoryTransaction.objects.get().on_hand_delta,2)
        for url in ["stock/","batches/","serials/","inventory-transactions/"]:
            r=self.client.get(BASE+url); self.assertEqual(r.status_code,200,r.data); self.assertTrue(r.data)
        r=self.post(f"stock/{row.pk}/reorder/",{"reorder_level":6}); self.assertEqual(r.status_code,200,r.data); self.assertEqual(r.data["reorder_level"],6)
        self.assertEqual(r.data["available_quantity"],5);self.assertEqual(r.data["untracked_quantity"],3)

    def test_duplicate_and_over_count_serial_validation(self):
        for values in [["x","X"],["a","b","c"],["bad code"]]:
            self.assertEqual(self.post("purchase-receipts/",self.draft(serials=values)).status_code,400)
        self.receive(serials=["x"])
        self.assertEqual(self.post("purchase-receipts/",self.draft(code="R2",serials=["X"])).status_code,400)
        batch=InventoryBatch.objects.get()
        self.assertEqual(self.post(f"batches/{batch.pk}/serials/",{"serials":["y"]}).status_code,200)
        self.assertEqual(self.post(f"batches/{batch.pk}/serials/",{"serials":["z"]}).status_code,400)

    def test_two_drafts_same_serial_second_confirmation_rolls_back(self):
        r1=self.post("purchase-receipts/",self.draft(code="A",serials=["same"])); r2=self.post("purchase-receipts/",self.draft(code="B",serials=["same"]))
        self.assertEqual((r1.status_code,r2.status_code),(201,201))
        self.assertEqual(self.post(f"purchase-receipts/{r1.data['id']}/confirm/",{}).status_code,200)
        self.assertEqual(self.post(f"purchase-receipts/{r2.data['id']}/confirm/",{}).status_code,409)
        self.assertEqual(PurchaseReceipt.objects.get(pk=r2.data["id"]).status,"Draft")
        self.assertEqual(InventoryBatch.objects.count(),1)

    def test_confirm_rolls_back_on_failure(self):
        r=self.post("purchase-receipts/",self.draft(serials=["s"])); rid=r.data["id"]
        with patch("accounts.warehouse_services.evaluate",side_effect=RuntimeError("simulated failure")):
            with self.assertRaises(RuntimeError): self.post(f"purchase-receipts/{rid}/confirm/",{})
        self.assertFalse(InventoryBatch.objects.exists());self.assertFalse(ProductSerial.objects.exists());self.assertFalse(InventoryTransaction.objects.exists())
        self.p.refresh_from_db();self.assertEqual(self.p.stock,3);self.assertEqual(PurchaseReceipt.objects.get(pk=rid).status,"Draft")

    def test_cod_reserves_and_cancel_releases_without_assigning_serial(self):
        self.receive(serials=["a","b"])
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.post("/api/cart/items",{"productId":self.p.sku,"quantity":2},format="json").status_code,200)
        r=self.client.post("/api/orders",{"receiver_name":"Test","phone":"0912345678","address":"Test","payment_method":"COD"},format="json")
        self.assertEqual(r.status_code,201,r.data); oid=r.data["order_id"]
        row=InventoryStock.objects.get(product=self.p);self.p.refresh_from_db()
        self.assertEqual((row.quantity_on_hand,row.reserved_quantity,self.p.stock),(5,2,3))
        self.assertEqual(InventoryBatch.objects.get().remaining_quantity,2)
        self.assertEqual(ProductSerial.objects.filter(status="Available").count(),2)
        self.assertEqual(InventoryTransaction.objects.get(order_id=oid).kind,"Reserve")
        cancel_order_and_restock(self.admin,oid)
        row.refresh_from_db();self.p.refresh_from_db();self.assertEqual((row.quantity_on_hand,row.reserved_quantity,self.p.stock),(5,0,5))
        self.assertEqual(Order.objects.get(pk=oid).status,"cancelled")

    def test_catalog_stock_cannot_remove_tracked_batch_and_price_audited(self):
        self.receive()
        url=BASE+f"products/{self.p.pk}/"
        self.assertEqual(self.client.patch(url,{"stock":1},format="json").status_code,409)
        self.assertEqual(self.client.patch(url,{"price":1500},format="json").status_code,200)
        history=PriceHistory.objects.get();self.assertEqual((history.old_price,history.new_price),(1000,1500))
        self.assertEqual(self.client.patch(url,{"stock":4},format="json").status_code,200)
        self.assertEqual(InventoryStock.objects.get(product=self.p).quantity_on_hand,4)
        self.assertEqual(InventoryTransaction.objects.latest("pk").kind,"Adjustment")

    def test_pricing_policy_validation_and_category_override(self):
        payload={"name":"General","category":None,"min_margin":"20","max_discount":"20","slow_moving_days":30,"auto_enabled":True}
        self.assertEqual(self.post("price-policies/",{**payload,"min_margin":100}).status_code,400)
        self.assertEqual(self.post("price-policies/",payload).status_code,201)
        self.assertEqual(self.post("price-policies/",{**payload,"name":"Duplicate"}).status_code,400)
        self.assertEqual(self.post("price-policies/",{**payload,"name":"Specific","category":self.category.pk,"min_margin":"10"}).status_code,201)
        self.receive(cost=900)
        r=self.client.get(BASE+"pricing/"); self.assertEqual(r.status_code,200,r.data);self.assertEqual(r.data[0]["suggested_price"],"1000")
        self.assertEqual(r.data[0]["policy_name"],"Specific")
        self.assertFalse(PriceAlert.objects.exists())

    def test_margin_alert_dedup_keep_and_restore(self):
        self.policy(); self.receive()
        alert=PriceAlert.objects.get(); self.assertEqual(alert.kind,"Margin")
        self.assertEqual(self.post(f"pricing/{self.p.pk}/evaluate/",{}).status_code,200)
        self.assertEqual(PriceAlert.objects.count(),1)
        r=self.post(f"price-alerts/{alert.pk}/resolve/",{"resolution":"KeepPrice"});self.assertEqual(r.status_code,200,r.data)
        self.p.refresh_from_db();self.assertEqual(self.p.pricing_mode,"Manual");self.assertFalse(PriceHistory.objects.exists())
        self.assertEqual(self.post(f"price-alerts/{alert.pk}/resolve/",{"resolution":"RestoreAuto"}).status_code,409)
        self.post(f"pricing/{self.p.pk}/evaluate/",{}); alert=PriceAlert.objects.get(status="Open")
        r=self.post(f"price-alerts/{alert.pk}/resolve/",{"resolution":"RestoreAuto"});self.assertEqual(r.status_code,200,r.data)
        self.p.refresh_from_db();self.assertEqual((self.p.price,self.p.pricing_mode),(Decimal(1125),"Auto"))
        self.assertEqual(PriceHistory.objects.get().new_price,1125); alert.refresh_from_db(); self.assertEqual(alert.resolved_by,self.admin); self.assertIsNotNone(alert.resolved_at)

    def test_clearance_floor_and_slow_moving(self):
        self.policy(margin=10,discount=20);self.receive(cost=700)
        InventoryBatch.objects.update(received_at=timezone.now()-timedelta(days=31))
        self.post(f"pricing/{self.p.pk}/evaluate/",{});alert=PriceAlert.objects.get(kind="SlowMoving")
        url=f"price-alerts/{alert.pk}/resolve/"
        self.assertEqual(self.post(url,{"resolution":"Clearance","price":799}).status_code,400)
        self.assertEqual(self.post(url,{"resolution":"Clearance","price":800}).status_code,200)
        self.p.refresh_from_db();self.assertEqual((self.p.price,self.p.pricing_mode),(800,"Clearance"))

    def test_auto_disabled_and_manual_version(self):
        self.policy(enabled=False);self.receive()
        alert=PriceAlert.objects.get(); self.assertEqual(self.post(f"price-alerts/{alert.pk}/resolve/",{"resolution":"RestoreAuto"}).status_code,409)
        self.p.refresh_from_db();version=self.p.updated_at.isoformat();url=f"pricing/{self.p.pk}/adjust/"
        self.assertEqual(self.post(url,{"price":1300,"reason":"Manual change","expected_updated_at":version}).status_code,200)
        self.assertEqual(self.post(url,{"price":1400,"reason":"Stale","expected_updated_at":version}).status_code,409)
        self.assertEqual(PriceHistory.objects.count(),1)

    def test_rbac_separate_permissions(self):
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.get(BASE+"stock/").status_code,200)
        self.assertEqual(self.post("suppliers/",{"name":"No"}).status_code,403)
        self.assertEqual(self.client.get(BASE+"pricing/").status_code,403)
        self.client.force_authenticate(self.pricer)
        self.assertEqual(self.client.get(BASE+"pricing/").status_code,200)
        self.assertEqual(self.post(f"pricing/{self.p.pk}/adjust/",{"price":1100,"reason":"Test"}).status_code,200)
        self.assertEqual(self.client.get(BASE+"stock/").status_code,403)
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get(BASE+"stock/").status_code,403)
        self.assertEqual(self.client.get(BASE+"pricing/").status_code,403)

    def test_database_reserved_constraint(self):
        with self.assertRaises(IntegrityError),transaction.atomic():
            InventoryStock.objects.create(product=self.p,quantity_on_hand=1,reserved_quantity=2)
