from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from django.contrib.auth.models import User, Group
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from .models import (Brand, Category, ProductModel, Product, Supplier, PurchaseReceipt,
                     PurchaseReceiptDetail, InventoryStock, InventoryBatch, InventoryTransaction,
                     Order, OrderItem, OrderAllocation, Promotion, Coupon, OrderSale, PricePolicy)
from .rbac import permission_rows

BASE = '/api/accounts/admin/reports/'
TZ = ZoneInfo('Asia/Ho_Chi_Minh')


class ReportTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser(username='report-admin')
        cls.viewer = User.objects.create_user(username='report-viewer')
        cls.customer = User.objects.create_user(username='report-customer')
        cls.employee = User.objects.create_user(username='report-employee')
        cls.employee.groups.add(Group.objects.get(name='Employee'))
        cls.role = Group.objects.create(name='Staff: ReportTest')
        cls.role.permissions.add(permission_rows()['reports.read']); cls.viewer.groups.add(cls.role)
        brand = Brand.objects.create(name='Report brand'); category = Category.objects.create(name='Report category')
        model = ProductModel.objects.create(name='Report model',brand=brand,category=category)
        cls.p = Product.objects.create(model=model,sku='REPORT-SKU',name='Laptop',price=9999,stock=3)
        InventoryStock.objects.create(product=cls.p,quantity_on_hand=5,reserved_quantity=2,reorder_level=3)
        cls.now = datetime(2026,12,1,0,5,tzinfo=TZ)
        supplier = Supplier.objects.create(name='=Unsafe formula')
        receipt = PurchaseReceipt.objects.create(receipt_code='RP-1',supplier=supplier,status='Confirmed',created_by=cls.admin,confirmed_by=cls.admin,confirmed_at=cls.now)
        detail = PurchaseReceiptDetail.objects.create(receipt=receipt,product=cls.p,quantity=4,unit_cost=700)
        cls.batch = InventoryBatch.objects.create(detail=detail,batch_code='REPORT-BATCH',quantity=4,remaining_quantity=2)
        InventoryBatch.objects.filter(pk=cls.batch.pk).update(received_at=timezone.now()-timedelta(days=100))
        PricePolicy.objects.create(name='Report policy',category=category,min_margin=20,max_discount=10,slow_moving_days=30)
        promo=Promotion.objects.create(name='Report promo',starts_at=cls.now-timedelta(days=1),ends_at=cls.now+timedelta(days=1))
        coupon=Coupon.objects.create(promotion=promo,code='REPORT10',kind='percent',value=10)
        for status, paid, method, value, qty, known, completed in [('completed','paid','COD',1800,2,True,True),('completed','paid','PAYOS',1000,1,False,True),('cancelled','unpaid','COD',1000,1,False,False),('pending','paid','PAYOS',1000,1,False,False),('completed','paid','COD',1000,1,False,False)]:
            o=Order.objects.create(user=cls.customer,receiver_name='A',phone='0912345678',address='B',status=status,payment_status=paid,payment_method=method,total_amount=value)
            Order.objects.filter(pk=o.pk).update(created_at=cls.now)
            line=OrderItem.objects.create(order=o,product=cls.p,product_sku=cls.p.sku,product_name=cls.p.name,quantity=qty,unit_price=1000)
            if known:
                OrderAllocation.objects.create(line=line,batch=cls.batch,quantity=qty)
                OrderSale.objects.create(order=o,owner=cls.customer,subtotal=2000,discount=200,coupon=coupon,coupon_code=coupon.code)
            elif completed:
                OrderAllocation.objects.create(line=line,quantity=qty)
            if completed:
                movement=InventoryTransaction.objects.create(product=cls.p,kind='Fulfill',on_hand_delta=-qty,reserved_delta=-qty,on_hand_after=5,reserved_after=2,order=o,actor=cls.admin,reason='test')
                InventoryTransaction.objects.filter(pk=movement.pk).update(created_at=cls.now)

    def setUp(self):
        self.client=APIClient();self.client.force_authenticate(self.admin)
        self.params={'start':'2026-12-01','end':'2026-12-01','group':'day'}

    def get(self, report='sales', **params):
        return self.client.get(BASE+report+'/',{**self.params,**params})

    def test_scope_required_and_revoked(self):
        for user in (self.customer,self.employee):
            self.client.force_authenticate(user)
            self.assertEqual(self.get().status_code,403)
            self.assertEqual(self.get(export='csv').status_code,403)
        self.client.force_authenticate(self.viewer)
        self.assertEqual(self.get().status_code,200)
        self.assertEqual(self.client.get('/api/accounts/admin/orders/').status_code,403)
        self.role.permissions.clear(); self.assertEqual(self.get().status_code,403)

    def test_sales_completion_and_unknown_cost(self):
        r=self.get();self.assertEqual(r.status_code,200,r.data);d=r.data;s=d['summary']
        self.assertEqual((s['revenue'],s['completed_orders'],s['units']),('2800',2,3))
        self.assertEqual((s['known_cost'],s['known_profit'],s['costed_revenue']),('1400','400','1800'))
        self.assertEqual(s['unknown_cost_orders'],1);self.assertEqual(s['unknown_completion_date_all_time'],1)
        self.assertEqual(s['created_orders'],5);self.assertEqual(d['statuses']['cancelled'],1)
        self.assertEqual(d['series'],[{'period':'2026-12-01','revenue':'2800'}])
        self.assertEqual(d['promotions'][0]['discount'],'200');self.assertEqual(d['top_products'][0]['quantity'],3)
        self.assertEqual(sum(int(x['value']) for x in d['payments']),4800)

    def test_timezone_filter_and_payment_method(self):
        r=self.get(start='2026-11-30',end='2026-11-30');self.assertEqual(r.data['summary']['revenue'],'0')
        r=self.get(method='PAYOS');self.assertEqual(r.data['summary']['revenue'],'1000');self.assertIsNone(r.data['summary']['known_profit'])
        self.assertEqual(self.get(start='2026-12-02').status_code,400)
        self.assertEqual(self.get(group='week').status_code,400)

    def test_purchase_csv_and_formula(self):
        r=self.get('purchases');self.assertEqual(r.status_code,200,r.data);self.assertEqual(r.data['summary'],{'receipts':1,'units':4,'total':'2800'})
        r=self.get('purchases',export='csv');self.assertEqual(r.status_code,200);self.assertTrue(r.content.startswith(b'\xef\xbb\xbf'));self.assertIn("'=Unsafe formula",r.content.decode('utf-8-sig'))
        r=self.get(export='csv');self.assertEqual(r.status_code,200);self.assertIn('1800,1400,400',r.content.decode('utf-8-sig'))

    def test_stock_snapshot_and_slow(self):
        r=self.get('stock');self.assertEqual(r.status_code,200,r.data);s=r.data['summary']
        self.assertEqual((s['on_hand'],s['reserved'],s['available'],s['known_batch_value']),(5,2,3,'1400'))
        self.assertEqual(r.data['rows'][0]['opening'],3);self.assertEqual(s['low_stock'],1);self.assertEqual(s['slow_batches'],1)
        self.assertEqual(s['inconsistent'],0)
        self.assertEqual(self.get('stock',export='csv').status_code,200)

    def test_read_only_and_empty_range(self):
        before=list(InventoryStock.objects.values());self.get();self.get('stock');self.get('purchases')
        self.assertEqual(before,list(InventoryStock.objects.values()))
        self.assertEqual(self.client.post(BASE+'sales/',{}).status_code,405)
        r=self.get(start='2026-12-02',end='2026-12-02');self.assertEqual(r.data['rows'],[]);self.assertEqual(r.data['summary']['revenue'],'0')
