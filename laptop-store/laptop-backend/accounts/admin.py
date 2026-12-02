from django.contrib import admin
from .models import ProductReview


@admin.register(ProductReview)
class ProductReviewAdmin(admin.ModelAdmin):
    list_display = ("product", "customer", "rating", "status", "created_at")
    list_filter = ("status", "rating")
    search_fields = ("product__sku", "product__name", "customer__username", "comment")
    readonly_fields = ("product", "customer", "rating", "comment", "created_at")
    list_select_related = ("product", "customer")

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
