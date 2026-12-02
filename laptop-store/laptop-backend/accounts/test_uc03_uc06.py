from datetime import timedelta
from unittest.mock import patch
from django.contrib.auth.models import User, Group
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient
from .models import (Brand, Category, ProductModel, Product, Supplier, InventoryStock,
                     InventoryBatch, ProductSerial, InventoryTransaction, Order, OrderAllocation,
                     Promotion, Coupon, OrderSale, PaymentLink, CartItem)
from .rbac import permission_rows
from .payos_gateway import signature, GatewayError
from .sales_services import fulfill
from .commerce_services import Conflict
from django.db import transaction

BASE='/api/accounts/admin/'
PAYOS={'PAYOS_CLIENT_ID':'test-client','PAYOS_API_KEY':'test-key','PAYOS_CHECKSUM_KEY':'test-checksum','PAYOS_RETURN_BASE':'http://localhost:5173'}

class SalesTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin=User.objects.create_superuser(username='sales-admin')
        cls.customer=User.objects.create_user(username='sales-customer')
        cls.other=User.objects.create_user(username='sales-other')
        cls.seller=User.objects.create_user(username='sales-seller')
        cls.promo_manager=User.objects.create_user(username='sales-promo')
        for u in (cls.customer,cls.other): u.groups.add(Group.objects.get(name='Customer'))
        for u,name,scope in [(cls.seller,'Staff: SalesTest','orders.manage'),(cls.promo_manager,'Staff: PromoTest','promotions.manage')]:
            g=Group.objects.create(name=name);g.permissions.add(permission_rows()[scope]);u.groups.add(g)
        b=Brand.objects.create(name='Sales brand');c=Category.objects.create(name='Sales category')
        m=ProductModel.objects.create(name='Sales model',brand=b,category=c)
        cls.p=Product.objects.create(model=m,sku='SALE-1',name='Laptop',price=1000,stock=2)
        cls.vendor=Supplier.objects.create(name='Sales vendor')
        now=timezone.now()
        cls.promo=Promotion.objects.create(name='Sale',starts_at=now-timedelta(days=1),ends_at=now+timedelta(days=1))
        cls.coupon=Coupon.objects.create(promotion=cls.promo,code='SALE10',kind='percent',value=10,max_uses=1)

    def setUp(self):
        self.client=APIClient();self.client.force_authenticate(self.customer)
        self.staff=APIClient();self.staff.force_authenticate(self.admin)
        self.delivery={'receiver_name':'A','phone':'0912345678','address':'B','payment_method':'COD'}

    def add(self,qty=1):
        r=self.client.post('/api/cart/items',{'productId':self.p.sku,'quantity':qty},format='json');self.assertEqual(r.status_code,200,r.data)
    def order(self,qty=1,**fields):
        self.add(qty);r=self.client.post('/api/orders',{**self.delivery,**fields},format='json');self.assertEqual(r.status_code,201,r.data);return int(r.data['order_id'])
    def action(self,pk,action,**body): return self.staff.post(f'{BASE}orders/{pk}/{action}/',body,format='json')
    def receive(self,qty=2,serials=None,code='RECEIPT'):
        r=self.staff.post(BASE+'purchase-receipts/',{'receipt_code':code,'supplier':self.vendor.pk,'details':[{'product':self.p.pk,'quantity':qty,'unit_cost':700,'serials':serials or []}]},format='json');self.assertEqual(r.status_code,201,r.data)
        r=self.staff.post(f'{BASE}purchase-receipts/{r.data["id"]}/confirm/',{'expected_updated_at':r.data['updated_at']},format='json');self.assertEqual(r.status_code,200,r.data)
    def stock(self):
        self.p.refresh_from_db();s=InventoryStock.objects.get(product=self.p);return s.quantity_on_hand,s.reserved_quantity,self.p.stock

    def test_promo_crud_and_permission_separation(self):
        self.client.force_authenticate(self.promo_manager)
        self.assertEqual(self.client.get(BASE+'orders/').status_code,403)
        self.assertEqual(self.client.get(BASE+'promotions/').status_code,200)
        now=timezone.now();payload={'name':'New','starts_at':now.isoformat(),'ends_at':(now+timedelta(days=1)).isoformat()}
        r=self.client.post(BASE+'promotions/',payload,format='json');self.assertEqual(r.status_code,201,r.data)
        pk=r.data['id'];self.assertEqual(self.client.patch(BASE+f'promotions/{pk}/',{'is_active':False},format='json').status_code,200)
        r=self.client.post(BASE+'coupons/',{'promotion':pk,'code':'new_1','kind':'fixed','value':100},format='json');self.assertEqual(r.status_code,201,r.data);self.assertEqual(r.data['code'],'NEW_1')
        self.assertEqual(self.client.delete(BASE+f'promotions/{pk}/').status_code,409)
        self.assertEqual(self.client.delete(BASE+f'coupons/{r.data["id"]}/').status_code,204)
        self.assertEqual(self.client.delete(BASE+f'promotions/{pk}/').status_code,204)
        self.client.force_authenticate(self.seller);self.assertEqual(self.client.get(BASE+'promotions/').status_code,403)

    def test_quote_checkout_snapshot_usage_and_cancel(self):
        self.add();q=self.client.post('/api/cart/quote',{'coupon_code':'sale10'},format='json');self.assertEqual(q.data['total_amount'],900)
        r=self.client.post('/api/orders',{**self.delivery,'coupon_code':'SALE10','expected_total':901},format='json');self.assertEqual(r.status_code,409)
        self.assertTrue(CartItem.objects.exists());self.assertFalse(Order.objects.exists())
        r=self.client.post('/api/orders',{**self.delivery,'coupon_code':'SALE10','expected_total':900,'checkout_key':'checkout-A'},format='json');self.assertEqual(r.status_code,201,r.data)
        pk=int(r.data['order_id']);sale=OrderSale.objects.get(order_id=pk);self.assertEqual((sale.subtotal,sale.discount,sale.coupon_code),(1000,100,'SALE10'))
        self.coupon.value=20;self.coupon.save();self.assertEqual(Order.objects.get(pk=pk).total_amount,900)
        self.client.force_authenticate(self.other);self.add();r=self.client.post('/api/cart/quote',{'coupon_code':'SALE10'},format='json');self.assertEqual(r.status_code,400)
        self.assertEqual(self.action(pk,'cancel').status_code,200);self.assertEqual(self.stock(),(2,0,2))
        r=self.client.post('/api/cart/quote',{'coupon_code':'SALE10'},format='json');self.assertEqual(r.data['total_amount'],800)
        self.assertEqual(self.staff.delete(BASE+f'coupons/{self.coupon.pk}/').status_code,409)

    def test_expired_disabled_minimum_coupon(self):
        self.add();self.coupon.min_total=2000;self.coupon.save()
        self.assertEqual(self.client.post('/api/cart/quote',{'coupon_code':'SALE10'},format='json').status_code,400)
        self.coupon.min_total=0;self.coupon.save();self.promo.is_active=False;self.promo.save()
        self.assertEqual(self.client.post('/api/cart/quote',{'coupon_code':'SALE10'},format='json').status_code,400)
        self.promo.is_active=True;self.promo.starts_at=timezone.now()-timedelta(days=3);self.promo.ends_at=timezone.now()-timedelta(days=2);self.promo.save()
        self.assertEqual(self.client.post('/api/cart/quote',{'coupon_code':'SALE10'},format='json').status_code,400)

    def test_checkout_idempotency_after_cart_cleared(self):
        pk=self.order(checkout_key='stable-key');r=self.client.post('/api/orders',{**self.delivery,'checkout_key':'stable-key'},format='json');self.assertEqual(r.status_code,201,r.data);self.assertEqual(int(r.data['order_id']),pk)
        self.assertEqual(Order.objects.count(),1);self.assertEqual(self.stock(),(2,1,1))
        r=self.client.post('/api/orders',{**self.delivery,'address':'changed','checkout_key':'stable-key'},format='json');self.assertEqual(r.status_code,409)

    def test_fulfill_serial_batch_and_no_double_stock(self):
        self.receive(serials=['SN1','SN2']);pk=self.order(2)
        self.assertEqual(self.stock(),(4,2,2));self.assertEqual(self.action(pk,'confirm').status_code,200)
        self.assertEqual(self.action(pk,'ship',serials=['SN2']).status_code,200)
        self.assertEqual(ProductSerial.objects.filter(status='Reserved').count(),2);self.assertEqual(self.stock(),(4,2,2))
        self.assertEqual(self.action(pk,'complete').status_code,409);self.assertEqual(self.action(pk,'paid').status_code,200)
        self.assertEqual(self.action(pk,'complete').status_code,200);self.assertEqual(self.stock(),(2,0,2));self.assertEqual(InventoryBatch.objects.get().remaining_quantity,0)
        self.assertEqual(ProductSerial.objects.filter(status='Sold').count(),2)
        self.assertEqual(self.action(pk,'complete').status_code,409);self.assertEqual(InventoryTransaction.objects.filter(order_id=pk,kind='Fulfill').count(),1)

    def test_serial_wrong_and_two_orders_not_same_unit(self):
        self.receive(qty=1,serials=['ONE']);a=self.order();b=self.order()
        for pk in (a,b): self.assertEqual(self.action(pk,'confirm').status_code,200)
        self.assertEqual(self.action(a,'ship',serials=['WRONG']).status_code,400);self.assertFalse(OrderAllocation.objects.exists())
        self.assertEqual(self.action(a,'ship',serials=['ONE']).status_code,200)
        self.assertEqual(self.action(b,'ship',serials=['ONE']).status_code,400)
        self.assertEqual(self.action(b,'ship').status_code,200);self.assertEqual(OrderAllocation.objects.filter(serial__isnull=False).count(),1)
        self.assertTrue(OrderAllocation.objects.filter(line__order_id=b,batch__isnull=True).exists())

    def test_unserialized_batch_and_opening(self):
        self.receive(qty=1);pk=self.order(3);self.action(pk,'confirm');r=self.action(pk,'ship');self.assertEqual(r.status_code,200,r.data)
        self.assertEqual(OrderAllocation.objects.filter(line__order_id=pk,batch__isnull=True).get().quantity,2)
        self.action(pk,'paid');self.assertEqual(self.action(pk,'complete').status_code,200);self.assertEqual(self.stock(),(0,0,0))

    def test_rollback_on_fulfill_error(self):
        self.receive(serials=['SN1','SN2']);pk=self.order();self.action(pk,'confirm');self.action(pk,'ship');self.action(pk,'paid')
        with patch('accounts.sales_services.move_stock',side_effect=Conflict('test')):
            self.assertEqual(self.action(pk,'complete').status_code,409)
        self.assertEqual(self.stock(),(4,1,3));self.assertEqual(InventoryBatch.objects.get().remaining_quantity,2);self.assertEqual(ProductSerial.objects.filter(status='Reserved').count(),1);self.assertEqual(Order.objects.get(pk=pk).status,'shipping')

    def test_staff_ownership_and_pdf(self):
        pk=self.order();self.assertEqual(self.client.get(BASE+'orders/').status_code,403)
        self.assertEqual(self.client.post(f'{BASE}orders/{pk}/confirm/',{},format='json').status_code,403)
        self.client.force_authenticate(self.other);self.assertEqual(self.client.get(f'/api/orders/{pk}').status_code,404)
        self.staff.force_authenticate(self.seller);self.assertEqual(self.staff.get(BASE+'orders/',{'q':str(pk)}).data['count'],1)
        self.assertEqual(self.staff.get(f'{BASE}orders/{pk}/invoice/').status_code,409)
        self.action(pk,'confirm');self.action(pk,'ship');self.action(pk,'paid');self.action(pk,'complete')
        r=self.staff.get(f'{BASE}orders/{pk}/invoice/');self.assertEqual(r.status_code,200);self.assertTrue(r.content.startswith(b'%PDF'))

    def test_pos_transaction_and_idempotency(self):
        self.staff.force_authenticate(self.seller);payload={**self.delivery,'items':[{'productId':self.p.sku,'quantity':1}],'expected_total':1000,'checkout_key':'pos-1','confirmed_paid':True}
        self.assertEqual(self.staff.post(BASE+'pos/',{**payload,'confirmed_paid':False},format='json').status_code,400)
        r=self.staff.post(BASE+'pos/',payload,format='json');self.assertEqual(r.status_code,201,r.data);self.assertEqual(r.data['status'],'completed');self.assertEqual(r.data['channel'],'pos');self.assertEqual(r.data['payment_status'],'paid')
        self.assertEqual(self.stock(),(1,0,1));r2=self.staff.post(BASE+'pos/',payload,format='json');self.assertEqual(r2.data['id'],r.data['id']);self.assertEqual(self.stock(),(1,0,1))
        r=self.staff.post(BASE+'pos/',{**payload,'checkout_key':'pos-2','items':[{'productId':self.p.sku,'quantity':2}]},format='json');self.assertEqual(r.status_code,409)

    def remote(self,link,**fields): return {'orderCode':link.order_code,'id':'abcd'*8,'amount':int(link.order.total_amount),'status':'PENDING','amountPaid':0,'amountRemaining':int(link.order.total_amount),**fields}
    def event(self,link,**fields):
        data={'orderCode':link.order_code,'paymentLinkId':'abcd'*8,'currency':'VND','code':'00','amount':int(link.order.total_amount),**fields};return {'data':data,'signature':signature(data,PAYOS['PAYOS_CHECKSUM_KEY'])}

    @patch.dict('os.environ',PAYOS)
    def test_payos_link_webhook_and_replay(self):
        pk=self.order(payment_method='PAYOS',checkout_key='payos-1');link=PaymentLink.objects.get(order_id=pk)
        self.assertEqual(self.action(pk,'paid').status_code,409)
        with patch('accounts.payos_gateway.request',return_value={**self.remote(link),'checkoutUrl':'https://pay.payos.vn/web/abc'}) as req:
            r=self.client.post(f'/api/orders/{pk}/payment',{},format='json');self.assertEqual(r.status_code,200,r.data);self.assertEqual(r.data['status'],'unpaid');self.assertEqual(req.call_count,1)
            r=self.client.post(f'/api/orders/{pk}/payment',{},format='json');self.assertEqual(r.status_code,200,r.data);self.assertEqual(req.call_args.args,(f'/{link.order_code}',))
        self.action(pk,'confirm');self.assertEqual(self.action(pk,'ship').status_code,409)
        payload=self.event(link);bad={**payload,'signature':'0'*64}
        with patch('accounts.payos_gateway.request') as req:
            self.assertEqual(APIClient().post('/api/payments/payos/webhook',bad,format='json').status_code,400);req.assert_not_called()
        with patch('accounts.payos_gateway.request',return_value=self.remote(link,status='PAID',amountPaid=999,amountRemaining=1)):
            self.assertEqual(APIClient().post('/api/payments/payos/webhook',payload,format='json').status_code,409)
        self.assertEqual(Order.objects.get(pk=pk).payment_status,'unpaid')
        with patch('accounts.payos_gateway.request',return_value=self.remote(link,status='PAID',amountPaid=1000,amountRemaining=0)):
            for _ in range(2): self.assertEqual(APIClient().post('/api/payments/payos/webhook',payload,format='json').status_code,200)
        self.assertEqual(Order.objects.get(pk=pk).payment_status,'paid');self.assertEqual(self.action(pk,'ship').status_code,200)

    @patch.dict('os.environ',PAYOS)
    def test_payos_uncertain_create_no_repost_and_cancel(self):
        pk=self.order(payment_method='PAYOS',checkout_key='payos-2');link=PaymentLink.objects.get(order_id=pk)
        with patch('accounts.payos_gateway.request',side_effect=GatewayError()) as req:
            for _ in range(2): self.assertEqual(self.client.post(f'/api/orders/{pk}/payment',{},format='json').status_code,503)
            self.assertEqual(req.call_args.args,(f'/{link.order_code}',));self.assertTrue(PaymentLink.objects.get(pk=link.pk).attempted)
        with patch('accounts.payos_gateway.request',return_value=self.remote(link,status='PENDING',amountPaid=100,amountRemaining=900)):
            self.assertEqual(self.action(pk,'cancel').status_code,409)
        with patch('accounts.payos_gateway.request',side_effect=[self.remote(link),{},self.remote(link,status='CANCELLED')]):
            self.assertEqual(self.action(pk,'cancel').status_code,200)
        self.assertEqual(self.stock(),(2,0,2))

    @patch.dict('os.environ',PAYOS)
    def test_payos_owner_and_mismatched_link(self):
        pk=self.order(payment_method='PAYOS',checkout_key='payos-3');link=PaymentLink.objects.get(order_id=pk)
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.post(f'/api/orders/{pk}/payment',{},format='json').status_code,404)
        self.client.force_authenticate(self.customer)
        with patch('accounts.payos_gateway.request',return_value={**self.remote(link,amount=99),'checkoutUrl':'https://pay.payos.vn/web/abc'}):
            self.assertEqual(self.client.post(f'/api/orders/{pk}/payment',{},format='json').status_code,503)
        self.assertEqual(Order.objects.get(pk=pk).payment_status,'unpaid')
