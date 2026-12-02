
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("accounts.commerce_urls")),
    path("api/accounts/", include("accounts.urls")),
    path("api/products/", include("accounts.product_urls")),
]
