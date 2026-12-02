from django.contrib.auth.models import Group, User
from django.test import TestCase
from rest_framework.test import APIClient
from .models import Brand, Category, ProductModel, Product


class CatalogTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.asus = Brand.objects.create(name="ASUS")
        cls.lenovo = Brand.objects.create(name="Lenovo")
        cls.gaming = Category.objects.create(name="Gaming")
        cls.office = Category.objects.create(name="Office")
        cls.tuf = ProductModel.objects.create(name="TUF Gaming", brand=cls.asus, category=cls.gaming, image_url="https://example.com/model.png")
        cls.legion = ProductModel.objects.create(name="Legion", brand=cls.lenovo, category=cls.gaming)
        cls.think = ProductModel.objects.create(name="ThinkPad", brand=cls.lenovo, category=cls.office)
        cls.a = Product.objects.create(model=cls.tuf, sku="TUF-8", name="Laptop TUF", price=100, stock=3, ram_gb=8, storage_gb=256, cpu="Intel Core i5")
        cls.b = Product.objects.create(model=cls.tuf, sku="TUF-16", name="Laptop TUF", price=200, stock=0, ram_gb=16, storage_gb=512, gpu="RTX 4060", image_urls=["https://example.com/variant.png"])
        cls.c = Product.objects.create(model=cls.legion, sku="LEGION-16", name="Laptop Legion", price=200, stock=5, ram_gb=16)
        cls.d = Product.objects.create(model=cls.think, sku="THINK-32", name="Laptop ThinkPad", price=300, stock=1, ram_gb=32)
        Product.objects.create(model=cls.tuf, sku="INACTIVE", name="Inactive", price=1, is_active=False)
        cls.employee = User.objects.create_user(username="catalog_employee")
        cls.employee.groups.add(Group.objects.get_or_create(name="Employee")[0])
        cls.customer = User.objects.create_user(username="catalog_customer")
        cls.customer.groups.add(Group.objects.get_or_create(name="Customer")[0])

    def ids(self, path="/api/products/"):
        response = self.client.get(path)
        self.assertEqual(response.status_code, 200, response.content)
        return [p["id"] for p in response.json()["results"]]

    def test_search_terms_brand_model_sku_and_relevance(self):
        self.assertEqual(set(self.ids("/api/products/?q=ASUS+TUF")), {"TUF-8", "TUF-16"})
        self.assertEqual(self.ids("/api/products/?q=TUF-16"), ["TUF-16"])
        self.assertEqual(self.ids("/api/products/?q=Intel+i5"), ["TUF-8"])
        self.assertEqual(self.ids("/api/products/?q=not-found"), [])

    def test_multi_filters_or_within_and_across(self):
        self.assertEqual(set(self.ids("/api/products/?brand=ASUS&brand=Lenovo&ram_gb=8&ram_gb=16&category=Gaming")), {"TUF-8", "TUF-16", "LEGION-16"})
        self.assertEqual(self.ids("/api/products/?brand=ASUS&ram_gb=16&max_price=200"), ["TUF-16"])
        self.assertEqual(self.ids("/api/products/?storage_gb=512&gpu=RTX+4060"), ["TUF-16"])

    def test_price_sort_and_validation(self):
        self.assertEqual(self.ids("/api/products/?min_price=200&max_price=300&sort=price_desc")[0], "THINK-32")
        for query in ["min_price=-1", "min_price=9&max_price=1", "max_price=abc", "ram_gb=0", "page=0", "sort=bad", "max_price=1000000000000"]:
            with self.subTest(query=query):
                self.assertEqual(self.client.get("/api/products/?" + query).status_code, 400)

    def test_pagination_stable_for_equal_prices(self):
        for i in range(8):
            Product.objects.create(model=self.tuf, sku=f"EXTRA-{i}", name="Same", price=200)
        first = self.ids("/api/products/?sort=price_asc&page=1")
        second = self.ids("/api/products/?sort=price_asc&page=2")
        self.assertEqual(len(first), 6)
        self.assertEqual(len(second), 6)
        self.assertFalse(set(first) & set(second))
        self.assertEqual(first, self.ids("/api/products/?sort=price_asc&page=1"))

    def test_facets_are_global_and_have_real_counts(self):
        data = self.client.get("/api/products/?q=missing").json()
        self.assertEqual(data["count"], 0)
        self.assertEqual({x["value"]: x["count"] for x in data["facets"]["ram_gb"]}, {"8": 1, "16": 2, "32": 1})
        self.assertTrue(next(x for x in data["filter_fields"] if x["name"] == "brand")["multiple"])
        self.assertNotIn("screen", [x["name"] for x in data["filter_fields"]])

    def test_detail_includes_exact_sku_and_real_siblings(self):
        data = self.client.get("/api/products/TUF-16/").json()
        self.assertEqual(data["id"], "TUF-16")
        self.assertEqual(data["stock"], 0)
        self.assertEqual(data["specs"]["RAM"], "16 GB")
        self.assertEqual(data["images"], ["https://example.com/variant.png", "https://example.com/model.png"])
        variants = {v["id"]: v for v in data["variants"]}
        self.assertEqual(set(variants), {"TUF-8", "TUF-16"})
        self.assertEqual(variants["TUF-8"]["specs"]["RAM"], "8 GB")
        self.assertEqual(variants["TUF-8"]["price"], 100)
        self.assertNotIn("GPU", variants["TUF-8"]["specs"])

    def test_visibility_of_inactive_product_model_brand_category(self):
        self.assertEqual(self.client.get("/api/products/INACTIVE/").status_code, 404)
        self.tuf.is_active = False
        self.tuf.save()
        self.assertEqual(self.client.get("/api/products/TUF-8/").status_code, 404)
        self.lenovo.is_active = False
        self.lenovo.save()
        self.assertEqual(self.ids(), [])
        self.lenovo.is_active = True
        self.lenovo.save()
        self.office.is_active = False
        self.office.save()
        self.assertNotIn("THINK-32", self.ids())

    def test_admin_can_write_specs_and_images_customer_cannot(self):
        client = APIClient()
        url = f"/api/accounts/admin/products/{self.a.pk}/"
        client.force_authenticate(self.customer)
        self.assertEqual(client.patch(url, {"ram_gb": 32}, format="json").status_code, 403)
        client.force_authenticate(self.employee)
        response = client.patch(url, {"ram_gb": 32, "image_urls": ["https://example.com/a.jpg", "https://example.com/a.jpg"]}, format="json")
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["image_urls"], ["https://example.com/a.jpg"])
        self.assertEqual(self.client.get("/api/products/TUF-8/").json()["specs"]["RAM"], "32 GB")
        for patch in [{"ram_gb": 0}, {"storage_gb": -1}, {"image_urls": ["ftp://example.com/a"]}, {"image_urls": "invalid"}]:
            self.assertEqual(client.patch(url, patch, format="json").status_code, 400)
        self.assertEqual(client.patch(url, {"ram_gb": None, "image_urls": []}, format="json").status_code, 200)
        self.assertNotIn("RAM", self.client.get("/api/products/TUF-8/").json()["specs"])

    def test_missing_specs_stay_missing_and_public_ignores_stale_auth(self):
        product = Product.objects.create(model=self.think, sku="NO-SPECS", name="Unknown specs", price=0)
        response = self.client.get(f"/api/products/{product.sku}/", HTTP_AUTHORIZATION="Bearer invalid")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["specs"], {})
        self.assertEqual(response.json()["images"], [])
