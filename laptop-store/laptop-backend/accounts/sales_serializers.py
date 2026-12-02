import re
from rest_framework import serializers
from .models import Promotion, Coupon
from .commerce_serializers import StrictInteger, TextField, MAX_TOTAL, CartLineSerializer, CheckoutSerializer

class PromotionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Promotion
        fields = "__all__"
    def validate(self, data):
        start = data.get("starts_at", getattr(self.instance, "starts_at", None))
        end = data.get("ends_at", getattr(self.instance, "ends_at", None))
        if not start or not end or end <= start:
            raise serializers.ValidationError("Thời gian kết thúc phải sau thời gian bắt đầu.")
        return data

class CouponSerializer(serializers.ModelSerializer):
    value = StrictInteger(min_value=1, max_value=MAX_TOTAL)
    min_total = StrictInteger(min_value=0, max_value=MAX_TOTAL, required=False)
    max_uses = StrictInteger(min_value=0, max_value=2147483647, required=False)
    per_user = StrictInteger(min_value=0, max_value=2147483647, required=False)
    class Meta:
        model = Coupon
        fields = "__all__"
    def validate_code(self, value):
        value = value.strip().upper()
        if not re.fullmatch(r"[A-Z0-9_-]{1,40}", value):
            raise serializers.ValidationError("Mã chỉ gồm chữ, số, dấu _ hoặc -.")
        qs = Coupon.objects.filter(code=value)
        if self.instance: qs = qs.exclude(pk=self.instance.pk)
        if qs.exists(): raise serializers.ValidationError("Mã đã tồn tại.")
        return value
    def validate(self, data):
        kind = data.get("kind", getattr(self.instance,"kind",None))
        value = data.get("value", getattr(self.instance,"value",0))
        if kind == "percent" and value > 100:
            raise serializers.ValidationError("Phần trăm tối đa 100.")
        return data

class QuoteSerializer(serializers.Serializer):
    coupon_code = TextField(max_length=40, allow_blank=True, required=False, default="")

class POSSerializer(CheckoutSerializer):
    items = CartLineSerializer(many=True, allow_empty=False, max_length=200)
    payment_method = serializers.ChoiceField(choices=["COD"], default="COD")
    checkout_key = TextField(max_length=64)
    confirmed_paid = serializers.BooleanField()
    def validate_confirmed_paid(self, value):
        if value is not True: raise serializers.ValidationError("Chỉ lập hóa đơn khi đã thu đủ tiền tại quầy.")
        return value
    def validate_coupon_code(self, value):
        if value: raise serializers.ValidationError("Mã giảm giá hiện áp dụng cho đơn trực tuyến của khách hàng.")
        return value
    def validate_items(self, rows):
        if len({x['productId'] for x in rows}) != len(rows):
            raise serializers.ValidationError("Không nhập trùng SKU.")
        return rows

class ShipSerializer(serializers.Serializer):
    serials = serializers.ListField(child=TextField(max_length=120), max_length=10000, required=False, default=list)
    def validate_serials(self, rows):
        rows = [x.strip().upper() for x in rows]
        if len(set(rows)) != len(rows): raise serializers.ValidationError("Serial trùng.")
        return rows
