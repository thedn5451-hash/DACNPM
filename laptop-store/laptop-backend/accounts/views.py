from collections.abc import Mapping
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.db.models import Sum, F, Q
from django.db import transaction, connection
from django.utils.dateparse import parse_datetime

from rest_framework import generics, permissions, status
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.settings import api_settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from .serializers import (
    RegisterSerializer, ProfileSerializer,
    ProductModelSerializer, ProductSerializer,
)
from .permissions import IsAdmin, IsEmployee, IsCustomer
from .rbac import role_of, user_scopes, DashboardPermission, CatalogPermission, STAFF_PREFIX, has_scope
from .management_views import AdminUserView, AdminUserDetailView, AdminRoleView
from .catalog_admin import SafeCatalogViewSet, CategoryViewSet, BrandViewSet
from .models import ProductModel, Product
from .catalog_views import PublicProductListView, PublicProductDetailView


# 1. Đăng ký tài khoản
class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_register"


# 2. Đăng nhập
class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_login"
    def post(self, request):
        if not isinstance(request.data, Mapping):
            return Response({"error": "Dữ liệu phải là object."}, status=400)
        username = request.data.get("username")
        password = request.data.get("password")

        if not isinstance(username, str) or not isinstance(password, str) or not username or not password or len(username) > 150 or len(password) > 256:
            return Response(
                {"error": "Vui lòng nhập tên đăng nhập và mật khẩu"},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = authenticate(
            username=username,
            password=password
        )

        if user is None:
            return Response(
                {"error": "Tên đăng nhập hoặc mật khẩu không đúng"},
                status=status.HTTP_401_UNAUTHORIZED
            )

        return Response({
            "message": "Đăng nhập thành công",
            "user": {
                "id": user.id,
                "username": user.username,
                "email": user.email
            }
        }, status=status.HTTP_200_OK)


# 3. Kiểm tra quyền Admin
class AdminOnlyView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response({
            "message": "Bạn có quyền Admin"
        })


# 4. Kiểm tra quyền Employee
class EmployeeOnlyView(APIView):
    permission_classes = [IsEmployee]

    def get(self, request):
        return Response({
            "message": "Bạn có quyền Employee hoặc Admin"
        })


# 5. Kiểm tra quyền Customer
class CustomerOnlyView(APIView):
    permission_classes = [IsCustomer]

    def get(self, request):
        return Response({
            "message": "Bạn có quyền Customer"
        })


# 6. Xem và cập nhật thông tin cá nhân
class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get_role(self, user):
        return role_of(user)

    # Xem thông tin cá nhân
    def get(self, request):
        serializer = ProfileSerializer(request.user)

        return Response({
            **serializer.data,
            "role": self.get_role(request.user),
            "permissions": user_scopes(request.user)
        })

    # Cập nhật thông tin cá nhân
    def patch(self, request):
        serializer = ProfileSerializer(
            request.user,
            data=request.data,
            partial=True
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response({
            "message": "Cập nhật thông tin thành công",
            "user": {
                **serializer.data,
                "role": self.get_role(request.user),
                "permissions": user_scopes(request.user)
            }
        })

class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_password"

    @transaction.atomic
    def post(self, request):
        if not isinstance(request.data, Mapping):
            return Response({"error": "Dữ liệu phải là object."}, status=400)
        from .commerce_services import lock_user
        lock_user(request.user)
        user = User.objects.select_for_update().get(pk=request.user.pk)

        old_password = request.data.get("old_password")
        new_password = request.data.get("new_password")

        if not isinstance(old_password, str) or not isinstance(new_password, str) or not old_password or not new_password or len(old_password) > 256 or len(new_password) > 256:
            return Response(
                {"error": "Vui lòng nhập đầy đủ mật khẩu"},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not user.check_password(old_password):
            return Response(
                {"error": "Mật khẩu cũ không đúng"},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            validate_password(new_password, user=user)
        except ValidationError as error:
            return Response(
                {"error": error.messages},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.set_password(new_password)
        user.save(update_fields=["password"])

        return Response({
            "message": "Đổi mật khẩu thành công. Vui lòng đăng nhập lại."
        })

class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if not isinstance(request.data, Mapping):
            return Response({"error": "Dữ liệu phải là object."}, status=400)
        refresh_token = request.data.get("refresh")

        if not isinstance(refresh_token, str) or not refresh_token or len(refresh_token) > 4096:
            return Response(
                {"error": "Vui lòng cung cấp Refresh Token"},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            token = RefreshToken(refresh_token)
            if str(token.get(api_settings.USER_ID_CLAIM)) != str(getattr(request.user, api_settings.USER_ID_FIELD)):
                return Response({"error": "Refresh token không thuộc tài khoản hiện tại."}, status=403)
            token.blacklist()

            return Response(
                {"message": "Đăng xuất thành công"},
                status=status.HTTP_200_OK
            )

        except TokenError:
            return Response(
                {"error": "Refresh Token không hợp lệ hoặc đã bị thu hồi"},
                status=status.HTTP_400_BAD_REQUEST
            )


class AdminDashboardView(APIView):
    permission_classes = [DashboardPermission]

    def get(self, request):
        return Response({
            "products": Product.objects.count(),
            "active_products": Product.objects.filter(is_active=True).count(),
            "models": ProductModel.objects.count(),
            "customers": User.objects.filter(groups__name="Customer").distinct().count(),
            "employees": User.objects.filter(Q(groups__name="Employee") | Q(groups__name__startswith=STAFF_PREFIX)).distinct().count(),
            "users": User.objects.count(),
            "stock": Product.objects.aggregate(total=Sum("stock"))["total"] or 0,
        })


class ProductModelViewSet(SafeCatalogViewSet):
    soft_delete = True
    queryset = ProductModel.objects.select_related("brand", "category").prefetch_related("variants").order_by("-updated_at")
    serializer_class = ProductModelSerializer
    permission_classes = [CatalogPermission]


class ProductViewSet(SafeCatalogViewSet):
    soft_delete = True

    def perform_create(self, serializer):
        from rest_framework.exceptions import PermissionDenied
        from .warehouse_services import stock_row
        if serializer.validated_data.get("stock", 0) and not has_scope(self.request.user, "inventory.write"):
            raise PermissionDenied("Không có quyền nhập tồn đầu kỳ.")
        if serializer.validated_data.get("price", 0) and not has_scope(self.request.user, "pricing.write"):
            raise PermissionDenied("Không có quyền thiết lập giá.")
        product = serializer.save()
        stock_row(product)
        from .models import InventoryTransaction
        InventoryTransaction.objects.create(product=product, kind="Opening", actor=self.request.user, on_hand_delta=product.stock, reserved_delta=0, on_hand_after=product.stock, reserved_after=0, reason="Tồn đầu kỳ khi tạo SKU")

    def perform_update(self, serializer):
        from rest_framework.exceptions import PermissionDenied
        from .warehouse_services import adjust_legacy_stock, change_price, evaluate
        product = serializer.instance
        stock = serializer.validated_data.get("stock", product.stock)
        price = serializer.validated_data.get("price", product.price)
        if stock != product.stock:
            if not has_scope(self.request.user, "inventory.write"):
                raise PermissionDenied("Không có quyền điều chỉnh tồn kho.")
            adjust_legacy_stock(product, self.request.user, stock)
        if price != product.price:
            if not has_scope(self.request.user, "pricing.write"):
                raise PermissionDenied("Không có quyền điều chỉnh giá.")
            change_price(product, self.request.user, price, "Manual", "Điều chỉnh từ catalog")
        serializer.save()
        if price != serializer.instance.price:
            raise RuntimeError("Không đồng bộ giá.")
        evaluate(serializer.instance)

    def update(self, request, *args, **kwargs):
        # Avoid stale form overwrites of stock/price after a COD checkout.
        with transaction.atomic():
            pk = kwargs.get("pk")
            try:
                rows = Product.objects.filter(pk=pk)
            except (ValueError, TypeError):
                return Response({"message": "Không tìm thấy sản phẩm."}, status=404)
            if connection.vendor == "sqlite":
                rows.update(stock=F("stock"))
            product = rows.select_for_update().first()
            expected = request.data.get("expected_updated_at")
            if product and expected is not None:
                try:
                    same = parse_datetime(str(expected)) == product.updated_at
                except (TypeError, ValueError):
                    same = False
                if not same:
                    return Response({"message": "Sản phẩm đã thay đổi. Tải lại danh sách trước khi sửa."}, status=409)
            return super().update(request, *args, **kwargs)

    queryset = Product.objects.select_related("model").order_by("-updated_at")
    serializer_class = ProductSerializer
    permission_classes = [CatalogPermission]
