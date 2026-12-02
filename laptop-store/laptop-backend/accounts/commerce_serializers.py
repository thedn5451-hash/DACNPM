import re
from rest_framework import serializers

MAX_QUANTITY = 2147483647
MAX_CART_LINES = 200
MAX_TOTAL = 9007199254740991  # exact integer range of JavaScript Number


class StrictInteger(serializers.IntegerField):
    default_error_messages = {
        "required": "Thiếu trường bắt buộc.", "null": "Không được để trống.",
        "invalid": "Phải là số nguyên hợp lệ.", "min_value": "Giá trị tối thiểu là {min_value}.",
        "max_value": "Giá trị tối đa là {max_value}.", "max_string_length": "Giá trị số quá dài.",
    }

    def to_internal_value(self, data):
        if isinstance(data, bool) or not isinstance(data, (int, str)) or not re.fullmatch(r"[0-9]+", str(data)):
            self.fail("invalid")
        return super().to_internal_value(data)


class TextField(serializers.CharField):
    default_error_messages = {
        "required": "Thiếu trường bắt buộc.", "null": "Không được để trống.",
        "invalid": "Phải là chuỗi hợp lệ.", "blank": "Không được để trống.",
        "max_length": "Tối đa {max_length} ký tự.", "min_length": "Tối thiểu {min_length} ký tự.",
    }


class CartLineSerializer(serializers.Serializer):
    productId = TextField(max_length=100, trim_whitespace=False)
    quantity = StrictInteger(min_value=1, max_value=MAX_QUANTITY)


class GuestCartSerializer(serializers.Serializer):
    items = CartLineSerializer(many=True, max_length=MAX_CART_LINES, error_messages={"required": "Thiếu danh sách sản phẩm.", "not_a_list": "Phải là danh sách.", "max_length": "Giỏ hàng tối đa 200 dòng."})

    def validate_items(self, rows):
        quantities = {}
        for row in rows:
            sku = row["productId"]
            quantities[sku] = quantities.get(sku, 0) + row["quantity"]
            if quantities[sku] > MAX_QUANTITY:
                raise serializers.ValidationError("Số lượng cộng dồn vượt giới hạn.")
        return quantities


class QuantitySerializer(serializers.Serializer):
    quantity = StrictInteger(min_value=0, max_value=MAX_QUANTITY)


class ExpectedLineSerializer(CartLineSerializer):
    unit_price = StrictInteger(min_value=0, max_value=999999999999)


class CheckoutSerializer(serializers.Serializer):
    receiver_name = TextField(max_length=200)
    phone = TextField(max_length=30)
    address = TextField(max_length=500)
    note = TextField(max_length=2000, allow_blank=True, required=False, default="")
    payment_method = serializers.ChoiceField(choices=["COD", "PAYOS"], error_messages={"invalid_choice": "Phương thức thanh toán không hợp lệ.", "required": "Vui lòng chọn COD.", "null": "Vui lòng chọn COD."})
    # Optional for older clients; phase 7 sends it as a comparison, never as pricing input.
    expected_items = ExpectedLineSerializer(many=True, required=False, max_length=MAX_CART_LINES)

    coupon_code = TextField(max_length=40, allow_blank=True, required=False, default="")
    expected_total = StrictInteger(min_value=0, max_value=MAX_TOTAL, required=False)
    checkout_key = TextField(max_length=64, required=False)

    def validate_phone(self, value):
        value = re.sub(r"[\s.-]", "", value)
        if not re.fullmatch(r"(?:0|\+84)[0-9]{9,10}", value):
            raise serializers.ValidationError("Số điện thoại phải bắt đầu bằng 0 hoặc +84, theo sau là 9–10 chữ số.")
        return value


class ReviewSerializer(serializers.Serializer):
    rating = StrictInteger(min_value=1, max_value=5)
    comment = TextField(max_length=2000, required=False, allow_blank=True, default="")
