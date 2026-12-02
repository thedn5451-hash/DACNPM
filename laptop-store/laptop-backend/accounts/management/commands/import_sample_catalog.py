import json
import re
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import Brand, Category, Product, ProductModel, InventoryStock, InventoryTransaction


def sample_gb(value):
    match = re.fullmatch(r"(\d+)\s*(GB|TB)(?:\s+SSD)?", str(value or "").strip(), re.IGNORECASE)
    if not match:
        return None
    number = int(match.group(1)) * (1024 if match.group(2).upper() == "TB" else 1)
    return number if 0 < number <= 2147483647 else None


class Command(BaseCommand):
    help = "Nhap danh sach laptop mau tu laptops.json vao SQLite/Django"

    def add_arguments(self, parser):
        parser.add_argument(
            "--file",
            default=str(
                Path(__file__).resolve().parents[4]
                / "sample-laptops"
                / "laptops.json"
            ),
        )
        parser.add_argument(
            "--clear",
            action="store_true",
            help="Xoa catalog hien tai truoc khi nhap",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        source = Path(options["file"])
        if not source.exists():
            raise ValueError(f"Khong tim thay file: {source}")

        with source.open("r", encoding="utf-8") as file:
            items = json.load(file)
        if not isinstance(items, list):
            raise ValueError("laptops.json phai chua mot danh sach.")

        if options["clear"]:
            raise CommandError("Không hỗ trợ --clear sau khi có quản lý kho/đơn hàng. Dùng database thử nghiệm riêng.")

        brand_count = category_count = model_count = product_count = 0
        for item in items:
            brand_name = str(item.get("brand") or "Khong ro").strip()
            brand, created = Brand.objects.get_or_create(name=brand_name)
            brand_count += int(created)

            categories = item.get("categories") or ["Khac"]
            category_name = str(categories[0]).strip()
            category, created = Category.objects.get_or_create(name=category_name)
            category_count += int(created)

            model_name = str(item["name"]).strip()
            model, created = ProductModel.objects.get_or_create(
                name=model_name,
                brand=brand,
                defaults={
                    "category": category,
                    "description": item.get("description", ""),
                    "is_active": True,
                },
            )
            model_count += int(created)

            sku = str(item["id"]).strip()[:100]
            # Sample imports must not overwrite a live product's stock or price.
            product, created = Product.objects.get_or_create(
                sku=sku,
                defaults={"model": model, "name": model_name, "price": int(item["price"]),
                          "stock": int(item.get("available_quantity", 0)), "is_active": True,
                          "cpu": str(item.get("processor") or "")[:160],
                          "ram_gb": sample_gb(item.get("ram")),
                          "storage_gb": sample_gb(item.get("storage")),
                          "gpu": str(item.get("graphics") or "")[:160]},
            )
            if created:
                InventoryStock.objects.create(product=product, quantity_on_hand=product.stock)
                InventoryTransaction.objects.create(product=product, kind="Opening", on_hand_delta=product.stock,
                    reserved_delta=0, on_hand_after=product.stock, reserved_after=0, reason="Tồn đầu kỳ nhập dữ liệu mẫu")
            product_count += int(created)

        self.stdout.write(self.style.SUCCESS(
            f"Imported {product_count} products; created {brand_count} brands, "
            f"{category_count} categories, {model_count} models."
        ))
