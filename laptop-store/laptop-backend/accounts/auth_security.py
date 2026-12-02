"""Authentication endpoints with scoped throttling and password-bound JWT refresh."""
from django.contrib.auth import get_user_model
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.throttling import ScopedRateThrottle
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.serializers import TokenRefreshSerializer, TokenObtainPairSerializer, PasswordField
from rest_framework_simplejwt.utils import get_md5_hash_password
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView


class SecureTokenObtainPairSerializer(TokenObtainPairSerializer):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields[self.username_field].max_length = 150
        self.fields["password"] = PasswordField(trim_whitespace=False, max_length=256)


class SecureTokenObtainPairView(TokenObtainPairView):
    serializer_class = SecureTokenObtainPairSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_login"


class PasswordBoundRefreshSerializer(TokenRefreshSerializer):
    def validate(self, attrs):
        token = self.token_class(attrs["refresh"])
        user = get_user_model().objects.filter(
            **{api_settings.USER_ID_FIELD: token.get(api_settings.USER_ID_CLAIM)}
        ).first()
        if (not user or not user.is_active or
                token.get(api_settings.REVOKE_TOKEN_CLAIM) != get_md5_hash_password(user.password)):
            raise AuthenticationFailed("Phiên không còn hợp lệ. Vui lòng đăng nhập lại.")
        return super().validate(attrs)


class SecureTokenRefreshView(TokenRefreshView):
    serializer_class = PasswordBoundRefreshSerializer
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_refresh"
