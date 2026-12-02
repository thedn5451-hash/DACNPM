import io
import os
from pathlib import Path
import unicodedata
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.db.models.deletion import ProtectedError
from django.http import HttpResponse
from rest_framework import permissions, viewsets
from rest_framework.exceptions import PermissionDenied, NotFound, ValidationError
from rest_framework.response import Response
from .models import Order, Promotion, Coupon, ProductSerial, Product
from .commerce_views import CommerceView, validated
from .commerce_services import order_data, cancel_order_and_restock, Conflict, lock_user
from .sales_serializers import PromotionSerializer, CouponSerializer, QuoteSerializer, POSSerializer, ShipSerializer
from . import sales_services as sales, payos_gateway as payos
from .rbac import has_scope

class ScopePermission(permissions.BasePermission):
    def has_permission(self,request,view): return has_scope(request.user,view.scope)

class PromoResource(viewsets.ModelViewSet):
    scope="promotions.manage"
    permission_classes=[ScopePermission]
    http_method_names=["get","post","patch","delete","head","options"]
    def perform_destroy(self,instance):
        try: instance.delete()
        except ProtectedError: raise Conflict("Bản ghi đang được sử dụng; hãy ngừng hoạt động.")
    def handle_exception(self,exc):
        if isinstance(exc,IntegrityError): exc=Conflict("Dữ liệu trùng hoặc không còn hợp lệ.")
        return super().handle_exception(exc)
    @transaction.atomic
    def create(self,request,*args,**kwargs):
        lock_user(request.user);return super().create(request,*args,**kwargs)
    @transaction.atomic
    def partial_update(self,request,*args,**kwargs):
        lock_user(request.user);return super().partial_update(request,*args,**kwargs)
    @transaction.atomic
    def destroy(self,request,*args,**kwargs):
        lock_user(request.user);return super().destroy(request,*args,**kwargs)
    def get_object(self):
        # Lock rows for changes (including coupon validation concurrent with checkout).
        if self.request.method in ("PATCH","DELETE"):
            qs=self.get_queryset().select_for_update()
            obj=qs.filter(pk=self.kwargs["pk"]).first()
            if not obj: raise NotFound()
            return obj
        return super().get_object()

class PromotionViewSet(PromoResource):
    queryset=Promotion.objects.order_by("-pk")
    serializer_class=PromotionSerializer

class CouponViewSet(PromoResource):
    queryset=Coupon.objects.order_by("-pk")
    serializer_class=CouponSerializer

class QuoteView(CommerceView):
    def post(self,request): return Response(sales.quote_cart(request.user,validated(QuoteSerializer,request)["coupon_code"]))

class PaymentView(CommerceView):
    def post(self,request,order_id): return Response(payos.create_link(request.user,order_id))

class PaymentStatusView(CommerceView):
    def post(self,request,order_id): return Response(payos.reconcile(request.user,order_id))

class WebhookView(CommerceView):
    permission_classes=[permissions.AllowAny]
    authentication_classes=[]
    def post(self,request): return Response(payos.webhook(request.data))

class StaffView(CommerceView):
    scope="orders.manage"
    permission_classes=[ScopePermission]


def staff_data(order):
    data=order_data(order,detail=True)
    data["username"]=order.user.username
    data["allocations"]=[{"sku":a.line.product_sku,"batch":a.batch.batch_code if a.batch_id else None,"serial":a.serial.serial_number if a.serial_id else None,"quantity":a.quantity} for line in order.items.all() for a in line.allocations.select_related("line","batch","serial")]
    return data

class AdminOrdersView(StaffView):
    def get(self,request):
        rows=Order.objects.select_related("user","sale").order_by("-pk")
        q=request.query_params.get("q","").strip()[:200]
        if q:
            cond=Q(receiver_name__icontains=q)|Q(phone__icontains=q)|Q(user__username__icontains=q)
            if q.isdigit() and len(q)<=18: cond|=Q(pk=int(q))
            rows=rows.filter(cond)
        status=request.query_params.get("status","")
        if status:
            if status not in Order.Status.values: raise ValidationError("Trạng thái không hợp lệ.")
            rows=rows.filter(status=status)
        from .catalog_views import integer
        page=integer(request.query_params.get("page","1"),"page",1000000,1)
        count=rows.count();start=(page-1)*20
        return Response({"count":count,"next":start+20<count,"results":[{**order_data(o),"username":o.user.username,"receiver_name":o.receiver_name} for o in rows[start:start+20]]})

class AdminOrderView(StaffView):
    def get(self,request,order_id):
        order=Order.objects.filter(pk=order_id).first()
        if not order: raise NotFound()
        return Response(staff_data(order))

class AdminOrderActionView(StaffView):
    def post(self,request,order_id,action):
        if action=="cancel": order=cancel_order_and_restock(request.user,order_id)
        elif action=="reconcile": order=payos.reconcile_staff(request.user,order_id)
        else: order=sales.transition(request.user,order_id,action,validated(ShipSerializer,request)["serials"] if action=="ship" else [])
        return Response(staff_data(order))

class AdminSerialCandidatesView(StaffView):
    def get(self,request,order_id):
        order=Order.objects.filter(pk=order_id).first()
        if not order: raise NotFound()
        rows=ProductSerial.objects.filter(batch__detail__product_id__in=order.items.values_list("product_id",flat=True),status="Available").select_related("batch__detail__product").order_by("batch__received_at","pk")
        return Response([{"serial":s.serial_number,"sku":s.batch.detail.product.sku,"batch":s.batch.batch_code} for s in rows[:1000]])

class AdminPOSView(StaffView):
    def get(self,request): return Response(list(Product.objects.filter(is_active=True,stock__gt=0,model__is_active=True,model__brand__is_active=True,model__category__is_active=True).order_by("sku").values("sku","name","price","stock")))
    def post(self,request): return Response(staff_data(sales.pos_sale(request.user,validated(POSSerializer,request))),status=201)

class InvoiceView(StaffView):
    def get(self,request,order_id):
        order=Order.objects.filter(pk=order_id).first()
        if not order: raise NotFound()
        if order.status!="completed" or order.payment_status!="paid": raise Conflict("Chỉ xuất hóa đơn đơn đã hoàn tất và thanh toán.")
        try:
            from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, TableStyle, Spacer
            from reportlab.lib.styles import getSampleStyleSheet
            from reportlab.lib import colors
        except ImportError: raise ValidationError("Cần cài reportlab để xuất PDF.")
        from xml.sax.saxutils import escape
        # Use a local TrueType font for Vietnamese when available. Never bundle
        # font binaries or require an Internet download at runtime.
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        paths=[os.environ.get("INVOICE_FONT_PATH"),str(Path(os.environ.get("WINDIR","C:/Windows"))/"Fonts"/"arial.ttf"),"/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
        font=None
        for name in paths:
            if name and Path(name).is_file():
                try:
                    pdfmetrics.registerFont(TTFont("LaptopStoreInvoice",name));font="LaptopStoreInvoice";break
                except Exception:
                    continue
        def plain(value):
            if font: return escape(str(value))
            normalized=unicodedata.normalize("NFKD",str(value).replace("đ","d").replace("Đ","D"))
            return escape("".join(c for c in normalized if not unicodedata.combining(c)).encode("ascii","replace").decode())
        styles=getSampleStyleSheet(); normal=styles["BodyText"]
        if font:
            normal.fontName=font;styles["Title"].fontName=font
        para=lambda v:Paragraph(plain(v),normal)
        data=order_data(order,True); buf=io.BytesIO(); doc=SimpleDocTemplate(buf,title=f"LaptopStore Invoice {order.pk}")
        flow=[Paragraph(plain(f"LAPTOPSTORE - HÓA ĐƠN #{order.pk}"),styles["Title"]),para(f"Ngày: {order.created_at:%Y-%m-%d %H:%M UTC}"),para(f"Người nhận: {order.receiver_name} | {order.phone}"),para(order.address),Spacer(1,12)]
        rows=[[para(x) for x in ("SKU / Sản phẩm","SL","Đơn giá (VND)","Thành tiền")]]
        for item in data["items"]: rows.append([para(item["product_id"]+" / "+item["product_name"]),para(item["quantity"]),para(f'{item["unit_price"]:,}'),para(f'{item["subtotal"]:,}')])
        table=Table(rows,colWidths=[210,35,95,100],repeatRows=1);table.setStyle(TableStyle([("BACKGROUND",(0,0),(-1,0),colors.lightgrey),("GRID",(0,0),(-1,-1),.4,colors.grey),("VALIGN",(0,0),(-1,-1),"TOP")]))
        flow.extend([table,Spacer(1,12),para(f'Giảm giá: {data.get("discount",0):,} VND'),para(f'Tổng thanh toán: {data["total_amount"]:,} VND ({order.payment_method})'),para("Chứng từ nội bộ - không phải hóa đơn điện tử thuế.")]);doc.build(flow)
        response=HttpResponse(buf.getvalue(),content_type="application/pdf");response["Content-Disposition"]=f'attachment; filename="invoice-{order.pk}.pdf"';return response
