import logging
from django.db import OperationalError
from django.db.models import Avg, Count
from rest_framework import permissions
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView
from . import commerce_services as service
from .commerce_serializers import CartLineSerializer, GuestCartSerializer, QuantitySerializer, CheckoutSerializer, ReviewSerializer
from .catalog_views import visible_products, integer
from .models import Order, ProductReview
from .permissions import IsCustomer

logger = logging.getLogger(__name__)


def flatten(value):
    if isinstance(value, dict):
        return "; ".join(f"{k}: {flatten(v)}" for k, v in value.items())
    if isinstance(value, list):
        return "; ".join(flatten(v) for v in value)
    return str(value)


class CommerceView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def handle_exception(self, exc):
        if isinstance(exc, OperationalError) and ("locked" in str(exc).lower() or (exc.args and exc.args[0] in (1205, 1213))):
            return Response({"message": "Dữ liệu đang được cập nhật. Vui lòng tải lại giỏ và thử lại."}, status=409)
        try:
            response = super().handle_exception(exc)
        except Exception:
            logger.exception("Commerce request failed")
            return Response({"message": "Lỗi hệ thống. Vui lòng kiểm tra lại trước khi thử lại."}, status=500)
        messages = {401: "Vui lòng đăng nhập hoặc làm mới phiên.", 403: "Bạn không có quyền thực hiện thao tác.",
                    405: "Phương thức không được hỗ trợ.", 415: "Định dạng dữ liệu không được hỗ trợ."}
        # Preserve DRF status, headers and original fields (WWW-Authenticate, etc.).
        data = response.data
        detail = data.get("detail", data) if isinstance(data, dict) else data
        response.data = {"message": messages.get(response.status_code, flatten(detail)), "errors": data}
        return response


def validated(cls, request):
    serializer = cls(data=request.data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


class CartPreviewView(CommerceView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        return Response(service.preview_cart(validated(GuestCartSerializer, request)["items"]))


class CartView(CommerceView):
    def get(self, request):
        return Response(service.get_cart(request.user))

    def delete(self, request):
        return Response(service.clear_cart(request.user))


class CartMergeView(CommerceView):
    def post(self, request):
        return Response(service.merge_cart(request.user, validated(GuestCartSerializer, request)["items"]))


class CartItemsView(CommerceView):
    def post(self, request):
        fields = validated(CartLineSerializer, request)
        return Response(service.edit_cart(request.user, fields["productId"], fields["quantity"], add=True))


class CartItemView(CommerceView):
    def put(self, request, sku):
        return Response(service.edit_cart(request.user, sku, validated(QuantitySerializer, request)["quantity"]))

    def delete(self, request, sku):
        return Response(service.edit_cart(request.user, sku, 0))


class OrdersView(CommerceView):
    def post(self, request):
        order = service.create_order(request.user, validated(CheckoutSerializer, request))
        return Response({"order_id": str(order.pk)}, status=201)

    def get(self, request):
        page = integer(request.query_params.get("page", "1"), "page", 1000000, 1)
        rows = Order.objects.filter(user=request.user).select_related("sale").order_by("-created_at", "-pk")
        count = rows.count()
        start = (page - 1) * 10
        return Response({"count": count, "next": start + 10 < count,
                         "results": [service.order_data(row) for row in rows[start:start + 10]]})


class OrderDetailView(CommerceView):
    def get(self, request, order_id):
        order = Order.objects.filter(user=request.user, pk=order_id).select_related("sale").first()
        if not order:
            raise NotFound("Không tìm thấy đơn hàng.")
        return Response(service.order_data(order, detail=True))


class ProductReviewsView(CommerceView):
    def get_permissions(self):
        return [permissions.AllowAny()] if self.request.method in permissions.SAFE_METHODS else [permissions.IsAuthenticated(), IsCustomer()]

    def get(self, request, sku):
        product = visible_products().filter(sku=sku).first()
        if not product or product.sku != sku:
            raise NotFound("Không tìm thấy sản phẩm đang bán.")
        page = integer(request.query_params.get("page", "1"), "page", 1000000, 1)
        rows = ProductReview.objects.filter(product=product, status=ProductReview.Status.APPROVED).order_by("-created_at", "-pk")
        aggregate = rows.aggregate(count=Count("pk"), average=Avg("rating"))
        start = (page - 1) * 10
        return Response({"count": aggregate["count"], "average_rating": aggregate["average"],
                         "next": start + 10 < aggregate["count"],
                         "results": [{"id": str(r.pk), "rating": r.rating, "comment": r.comment,
                                      "created_at": r.created_at} for r in rows[start:start + 10]]})

    def post(self, request, sku):
        review = service.submit_review(request.user, sku, validated(ReviewSerializer, request))
        return Response({"id": str(review.pk), "status": review.status,
                         "message": "Đã gửi đánh giá, đang chờ duyệt."}, status=201)
