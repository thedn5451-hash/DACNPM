"""Account administration and role assignment. No API can create a superuser."""
from django.contrib.auth.models import Group, User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.db.models import Q
from rest_framework import serializers
from rest_framework.exceptions import ValidationError, PermissionDenied, NotFound
from rest_framework.response import Response
from rest_framework.views import APIView
from .permissions import IsAdmin
from .rbac import AccountPermission, STAFF_PREFIX, SCOPES, permission_rows, group_scopes, staff_groups


class UserFields(serializers.Serializer):
    email = serializers.EmailField(required=False, allow_blank=True, max_length=254)
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    is_active = serializers.BooleanField(required=False)
    roles = serializers.ListField(child=serializers.CharField(max_length=150), required=False, max_length=20)


class CreateUserFields(UserFields):
    username = serializers.CharField(min_length=3, max_length=150, validators=User._meta.get_field("username").validators)
    password = serializers.CharField(write_only=True, min_length=8, max_length=256, trim_whitespace=False)
    role = serializers.ChoiceField(choices=["Employee", "Customer"])


def user_data(user):
    return {"id": user.pk, "username": user.username, "email": user.email,
            "first_name": user.first_name, "last_name": user.last_name, "is_active": user.is_active,
            "is_superuser": user.is_superuser, "date_joined": user.date_joined,
            "roles": [g.name for g in user.groups.all()]}


def allowed_target(actor, user):
    if user.is_superuser or user.pk == actor.pk:
        raise PermissionDenied("Không được thay đổi superuser hoặc chính tài khoản đang đăng nhập qua API này.")
    if not actor.is_superuser and (user.is_staff or user.groups.filter(staff_groups()).exists() or not user.groups.filter(name="Customer").exists()):
        raise PermissionDenied("Chỉ được quản lý tài khoản khách hàng thông thường.")


class AdminUserView(APIView):
    permission_classes = [AccountPermission]

    def get(self, request):
        users = User.objects.prefetch_related("groups").order_by("-date_joined", "-pk")
        if not request.user.is_superuser:
            users = users.filter(groups__name="Customer", is_superuser=False, is_staff=False).exclude(groups__name="Employee").exclude(groups__name__startswith=STAFF_PREFIX).distinct()
        return Response([user_data(user) for user in users])

    @transaction.atomic
    def post(self, request):
        serializer = CreateUserFields(data=request.data)
        serializer.is_valid(raise_exception=True)
        fields = dict(serializer.validated_data)
        role = fields.pop("role")
        if "roles" in fields or "is_active" in fields:
            raise ValidationError("Gán vai trò và trạng thái bằng chức năng cập nhật tài khoản.")
        if not request.user.is_superuser and role != "Customer":
            raise PermissionDenied("Chỉ Admin được tạo nhân viên.")
        password = fields.pop("password")
        user = User(**fields)
        try:
            validate_password(password, user=user)
        except DjangoValidationError as exc:
            raise ValidationError({"password": exc.messages}) from exc
        user.set_password(password)
        try:
            with transaction.atomic():
                user.save(force_insert=True)
        except IntegrityError as exc:
            raise ValidationError({"username": "Tên đăng nhập đã tồn tại."}) from exc
        user.groups.add(Group.objects.get_or_create(name=role)[0])
        return Response({"message": "Tạo tài khoản thành công.", "id": user.pk}, status=201)


class AdminUserDetailView(APIView):
    permission_classes = [AccountPermission]

    @transaction.atomic
    def patch(self, request, user_id):
        user = User.objects.select_for_update().filter(pk=user_id).first()
        if not user:
            raise NotFound("Không tìm thấy tài khoản.")
        allowed_target(request.user, user)
        serializer = UserFields(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        fields = dict(serializer.validated_data)
        if "roles" in fields:
            if not request.user.is_superuser:
                raise PermissionDenied("Chỉ Admin được gán vai trò.")
            roles = set(fields.pop("roles"))
            if "Customer" in roles and len(roles) != 1:
                raise ValidationError("Customer không thể kết hợp với vai trò nhân viên.")
            groups = list(Group.objects.select_for_update().filter(name__in=roles).filter(staff_groups() | Q(name="Customer")))
            if {group.name for group in groups} != roles:
                raise ValidationError("Có vai trò không tồn tại hoặc không được phép gán.")
            # Preserve unrelated groups used by other systems.
            user.groups.remove(*user.groups.filter(staff_groups() | Q(name="Customer")))
            user.groups.add(*groups)
        for key, value in fields.items():
            setattr(user, key, value)
        if fields:
            user.save(update_fields=list(fields))
        return Response(user_data(user))

    @transaction.atomic
    def delete(self, request, user_id):
        user = User.objects.select_for_update().filter(pk=user_id).first()
        if not user:
            raise NotFound()
        allowed_target(request.user, user)
        user.is_active = False
        user.save(update_fields=["is_active"])
        return Response({"message": "Đã vô hiệu hóa tài khoản."})


class RoleFields(serializers.Serializer):
    name = serializers.CharField(max_length=140)
    permissions = serializers.ListField(child=serializers.ChoiceField(choices=list(SCOPES)), max_length=len(SCOPES), allow_empty=True)


def role_data(group):
    return {"id": group.pk, "name": group.name, "permissions": group_scopes(group),
            "member_count": group.user_set.count(), "system": not group.name.startswith(STAFF_PREFIX)}


class AdminRoleView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response([role_data(group) for group in Group.objects.order_by("name")])

    @transaction.atomic
    def post(self, request):
        serializer = RoleFields(data=request.data)
        serializer.is_valid(raise_exception=True)
        name = serializer.validated_data["name"]
        name = name if name.startswith(STAFF_PREFIX) else STAFF_PREFIX + name
        if not name[len(STAFF_PREFIX):].strip() or name[len(STAFF_PREFIX):].strip().casefold() in {"admin", "employee", "customer"}:
            raise ValidationError("Tên vai trò không hợp lệ.")
        try:
            with transaction.atomic():
                group = Group.objects.create(name=name)
        except IntegrityError as exc:
            raise ValidationError("Tên vai trò đã tồn tại.") from exc
        set_permissions(group, serializer.validated_data["permissions"])
        return Response(role_data(group), status=201)


def set_permissions(group, scopes):
    rows = permission_rows()
    if not set(scopes).issubset(rows):
        raise ValidationError("Thiếu cấu hình quyền. Hãy chạy migration.")
    # Only replace app-managed permissions, preserve unrelated Django permissions.
    group.permissions.remove(*rows.values())
    group.permissions.add(*(rows[scope] for scope in set(scopes)))


class AdminRoleDetailView(APIView):
    permission_classes = [IsAdmin]

    @transaction.atomic
    def patch(self, request, role_id):
        group = Group.objects.select_for_update().filter(pk=role_id).first()
        if not group:
            raise NotFound()
        if not (group.name == "Employee" or group.name.startswith(STAFF_PREFIX)):
            raise PermissionDenied("Không được sửa vai trò hệ thống này.")
        serializer = RoleFields(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        fields = serializer.validated_data
        if "name" in fields:
            name = fields["name"]
            if group.name == "Employee" and name != "Employee":
                raise ValidationError("Không được đổi tên Employee.")
            if group.name != "Employee":
                name = name if name.startswith(STAFF_PREFIX) else STAFF_PREFIX + name
                if not name[len(STAFF_PREFIX):].strip() or name[len(STAFF_PREFIX):].strip().casefold() in {"admin", "employee", "customer"}:
                    raise ValidationError("Tên vai trò không hợp lệ.")
                group.name = name
                try:
                    with transaction.atomic():
                        group.save(update_fields=["name"])
                except IntegrityError as exc:
                    raise ValidationError("Tên vai trò đã tồn tại.") from exc
        if "permissions" in fields:
            set_permissions(group, fields["permissions"])
        return Response(role_data(group))

    @transaction.atomic
    def delete(self, request, role_id):
        group = Group.objects.select_for_update().filter(pk=role_id).first()
        if not group:
            raise NotFound()
        if not group.name.startswith(STAFF_PREFIX):
            raise PermissionDenied("Không được xóa vai trò hệ thống.")
        if group.user_set.exists():
            return Response({"message": "Vai trò đang được gán cho tài khoản."}, status=409)
        group.delete()
        return Response(status=204)


class PermissionListView(APIView):
    permission_classes = [IsAdmin]

    def get(self, request):
        return Response([{"code": code, "label": data[1]} for code, data in SCOPES.items()])
