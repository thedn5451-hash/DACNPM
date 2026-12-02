"""PayOS REST integration; no client-supplied payment status is trusted.
A single durable provider order code is created with the local order. After any
uncertain create, only query that code, never create a second payment request.
"""
import hashlib
import hmac
import json
import os
from urllib.request import Request, urlopen
from urllib.parse import urlsplit
from urllib.error import URLError
from django.db import transaction, connection
from django.db.models import F
from django.utils import timezone
from rest_framework.exceptions import APIException, ValidationError, NotFound
from .models import Order, PaymentLink
from .commerce_services import Conflict, lock_user

BASE="https://api-merchant.payos.vn/v2/payment-requests"

class GatewayError(APIException):
    status_code=503
    default_detail="Chưa xác minh được PayOS. Kiểm tra lại đơn trước khi thử tiếp."


def configured():
    return all(os.environ.get(k) for k in ("PAYOS_CLIENT_ID","PAYOS_API_KEY","PAYOS_CHECKSUM_KEY","PAYOS_RETURN_BASE"))


def signature(data, key):
    # PayOS webhook data is flat. Refuse unknown structured values rather than
    # guessing their canonicalization. null and 'undefined' normalize to empty.
    def scalar(v):
        if v is None or v in ("null","undefined"): return ""
        if isinstance(v,bool): return str(v).lower()
        if isinstance(v,(str,int)): return str(v)
        raise ValidationError("Dữ liệu chữ ký không hợp lệ.")
    return hmac.new(key.encode(),"&".join(f"{k}={scalar(data[k])}" for k in sorted(data)).encode(),hashlib.sha256).hexdigest()


def request(path="", payload=None):
    if not configured(): raise GatewayError("PayOS chưa được cấu hình.")
    headers={"x-client-id":os.environ["PAYOS_CLIENT_ID"],"x-api-key":os.environ["PAYOS_API_KEY"],"Content-Type":"application/json","Accept":"application/json"}
    try:
        with urlopen(Request(BASE+path,data=None if payload is None else json.dumps(payload).encode(),headers=headers,method="GET" if payload is None else "POST"),timeout=8) as response:
            result=json.loads(response.read(1024*1024))
    except (URLError, OSError, ValueError) as exc:
        raise GatewayError() from exc
    if not isinstance(result,dict) or result.get("code")!="00" or not isinstance(result.get("data"),dict): raise GatewayError()
    return result["data"]


def return_url(order):
    base=os.environ["PAYOS_RETURN_BASE"].rstrip("/")
    u=urlsplit(base)
    if (u.scheme!="https" and not (u.scheme=="http" and u.hostname in ("localhost","127.0.0.1"))) or not u.hostname or u.username or u.password or u.query or u.fragment:
        raise GatewayError("PAYOS_RETURN_BASE không hợp lệ.")
    return f"{base}/orders/{order.pk}"


def checked_url(value):
    if not isinstance(value,str) or len(value)>1000: raise GatewayError()
    u=urlsplit(value)
    if u.scheme!="https" or not u.hostname or not u.hostname.endswith(".payos.vn") or u.username or u.password or u.port not in (None,443): raise GatewayError("Địa chỉ thanh toán không hợp lệ.")
    return value


def validate_remote(link,data):
    if type(data.get("orderCode")) is not int or data["orderCode"]!=link.order_code or type(data.get("amount")) is not int or data["amount"]!=int(link.order.total_amount): raise GatewayError("PayOS trả mã hoặc số tiền không khớp.")
    provider=data.get("id") or data.get("paymentLinkId")
    if not isinstance(provider,str) or not provider or len(provider)>100 or (link.provider_id and link.provider_id!=provider): raise GatewayError("Mã liên kết PayOS không khớp.")
    return provider


def apply_status(link,data):
    provider=validate_remote(link,data)
    status=data.get("status")
    if status not in ("PENDING","PROCESSING","PAID","CANCELLED","EXPIRED","FAILED","UNDERPAID"): raise GatewayError("Trạng thái PayOS không hợp lệ.")
    if link.order.payment_status=="paid" and status!="PAID": raise Conflict("PayOS trả trạng thái mâu thuẫn với đơn đã thanh toán.")
    link.provider_id=provider;link.provider_status=status
    if status=="PAID":
        if type(data.get("amountPaid")) is not int or data["amountPaid"]!=int(link.order.total_amount) or type(data.get("amountRemaining")) is not int or data["amountRemaining"]!=0: raise Conflict("Số tiền PayOS không khớp, cần đối soát.")
        if link.order.status==Order.Status.CANCELLED: raise Conflict("Đơn đã hủy nhưng PayOS báo đã trả tiền; cần đối soát thủ công.")
        if link.order.payment_status!="paid":
            link.order.payment_status="paid";link.order.save(update_fields=["payment_status"]);link.paid_at=timezone.now()
    link.save(update_fields=["provider_id","provider_status","paid_at"])


def owned_order(user, order_id):
    lock_user(user)
    order=Order.objects.select_for_update().filter(pk=order_id,user=user).first()
    if not order: raise NotFound("Không tìm thấy đơn.")
    if order.payment_method!="PAYOS": raise ValidationError("Đơn không sử dụng PayOS.")
    link=PaymentLink.objects.select_for_update().filter(order=order).first()
    if not link: raise Conflict("Thiếu mã giao dịch PayOS.")
    link.order=order
    return order,link


def create_link(user, order_id):
    # Claim the one submission in a committed transaction before touching PayOS.
    # A crash or timeout leaves the claim durable. Repeated calls only GET the code.
    with transaction.atomic():
        order,link=owned_order(user,order_id)
        if order.status not in ("pending","confirmed") or order.payment_status=="paid": raise Conflict("Đơn không còn cần thanh toán.")
        if link.attempted:
            data=request(f"/{link.order_code}");apply_status(link,data)
            if link.provider_status=="PENDING" and not link.checkout_url:
                if data.get("checkoutUrl"):
                    link.checkout_url=checked_url(data["checkoutUrl"]);link.save(update_fields=["checkout_url"])
                else: raise GatewayError("Đã có giao dịch nhưng chưa lấy được URL; cần đối soát.")
            return payment_data(link)
        if not configured(): raise GatewayError("PayOS chưa được cấu hình.")
        url=return_url(order)
        fields={"orderCode":link.order_code,"amount":int(order.total_amount),"description":f"LS{link.order_code}"[-9:],"returnUrl":url,"cancelUrl":url}
        fields["signature"]=signature(fields,os.environ["PAYOS_CHECKSUM_KEY"])
        link.attempted=True;link.save(update_fields=["attempted"])
    with transaction.atomic():
        order,link=owned_order(user,order_id)
        if order.status not in ("pending","confirmed") or order.payment_status=="paid": raise Conflict("Đơn không còn cần thanh toán.")
        data=request(payload=fields)
        provider=validate_remote(link,data)
        link.checkout_url=checked_url(data.get("checkoutUrl"));link.provider_id=provider;link.provider_status="PENDING"
        link.save(update_fields=["checkout_url","provider_id","provider_status"])
        return payment_data(link)


def payment_data(link):
    return {"order_id":str(link.order_id),"status":link.order.payment_status,"provider_status":link.provider_status,"checkout_url":link.checkout_url if link.order.payment_status=="unpaid" and link.order.status!="cancelled" and link.provider_status=="PENDING" else ""}


@transaction.atomic
def reconcile(user,order_id):
    order,link=owned_order(user,order_id)
    if link.attempted: apply_status(link,request(f"/{link.order_code}"))
    return payment_data(link)


@transaction.atomic
def webhook(payload):
    key=os.environ.get("PAYOS_CHECKSUM_KEY")
    if not key: raise GatewayError("Chưa cấu hình webhook.")
    if not isinstance(payload,dict) or not isinstance(payload.get("data"),dict) or not isinstance(payload.get("signature"),str): raise ValidationError("Webhook không hợp lệ.")
    data=payload["data"]
    if not hmac.compare_digest(signature(data,key),payload["signature"].lower()): raise ValidationError("Chữ ký webhook không hợp lệ.")
    code=data.get("orderCode")
    if type(code) is not int or code<=0 or code>9007199254740991: raise ValidationError("Mã giao dịch không hợp lệ.")
    if data.get("code")!="00" or data.get("currency")!="VND": raise ValidationError("Giao dịch không hợp lệ.")
    # Unknown signed test event (PayOS webhook registration) is acknowledged.
    if connection.vendor=="sqlite": Order.objects.filter(payment_link__order_code=code).update(status=F("status"))
    order=Order.objects.select_for_update().filter(payment_link__order_code=code).first()
    if not order: return {"received":True}
    link=PaymentLink.objects.select_for_update().get(order=order)
    link.order=order
    if not link.attempted or (link.provider_id and data.get("paymentLinkId")!=link.provider_id): raise Conflict("Giao dịch PayOS không khớp.")
    remote=request(f"/{code}")
    if data.get("paymentLinkId")!=(remote.get("id") or remote.get("paymentLinkId")): raise Conflict("Mã liên kết webhook không khớp.")
    apply_status(link,remote)
    return {"received":True}


@transaction.atomic
def reconcile_staff(actor, order_id):
    from .sales_services import locked_order
    order = locked_order(actor,order_id)
    if order.payment_method!="PAYOS": raise ValidationError("Đơn không dùng PayOS.")
    link=PaymentLink.objects.select_for_update().filter(order=order).first()
    if not link: raise Conflict("Thiếu mã giao dịch PayOS.")
    link.order=order
    if link.attempted: apply_status(link,request(f"/{link.order_code}"))
    return order


def ensure_cancelled(order):
    # Called inside the cancellation transaction, order already locked.
    link=PaymentLink.objects.select_for_update().filter(order=order).first()
    if not link: raise Conflict("Thiếu giao dịch PayOS; cần đối soát.")
    if not link.attempted: return
    data=request(f"/{link.order_code}");validate_remote(link,data)
    if type(data.get("amountPaid")) is not int or data["amountPaid"]!=0: raise Conflict("PayOS đã nhận tiền; không hủy tự động.")
    if data.get("status")=="PENDING":
        request(f"/{link.order_code}/cancel",{"cancellationReason":"Merchant cancelled order"})
        data=request(f"/{link.order_code}");validate_remote(link,data)
    if data.get("status") not in ("CANCELLED","EXPIRED") or type(data.get("amountPaid")) is not int or data["amountPaid"]!=0: raise Conflict("Chưa xác nhận PayOS đã hủy và chưa nhận tiền.")
    link.provider_status=data["status"];link.save(update_fields=["provider_status"])
