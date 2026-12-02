"""Regression tests for catalog administration, RBAC and image validation."""
from io import BytesIO
from unittest.mock import patch
from django.contrib.auth.models import Group, User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.db import transaction, IntegrityError
from rest_framework.test import APIClient
from PIL import Image
from .models import Brand, Category, ProductModel, Product, Attribute, AttributeOption, ProductAttributeValue, ProductReview, Order, OrderItem
from .rbac import permission_rows
from .image_upload import ImageUnavailable

BASE = "/api/accounts/admin/"


class ManagementTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_superuser("root")
        cls.employee = User.objects.create_user("staff")
        cls.employee.groups.add(Group.objects.get(name="Employee"))
        cls.customer = User.objects.create_user("buyer")
        cls.customer.groups.add(Group.objects.get(name="Customer"))
        cls.reader = User.objects.create_user("readonly")
        cls.role = Group.objects.create(name="Staff: Viewer")
        cls.role.permissions.add(permission_rows()["catalog.read"])
        cls.reader.groups.add(cls.role)
        cls.brand = Brand.objects.create(name="Test brand")
        cls.cat = Category.objects.create(name="Test category")
        cls.model = ProductModel.objects.create(name="M", brand=cls.brand, category=cls.cat)
        cls.product = Product.objects.create(model=cls.model, sku="P1", name="P1", price=100, stock=5, ram_gb=16)
        cls.review = ProductReview.objects.create(product=cls.product, customer=cls.customer, rating=5, comment="Good")

    def as_user(self, user):
        client = APIClient()
        client.force_authenticate(user)
        return client

    def admin_client(self):
        return self.as_user(self.admin)

    def post(self, path, body, user=None):
        return self.as_user(user or self.admin).post(BASE+path, body, format="json")

    def test_default_employee_keeps_catalog_and_review_permissions(self):
        c = self.as_user(self.employee)
        for endpoint in ["dashboard/", "brands/", "categories/", "products/", "attributes/", "reviews/"]:
            self.assertEqual(c.get(BASE+endpoint).status_code, 200, endpoint)
        self.assertEqual(c.get(BASE+"roles/").status_code, 403)
        self.assertEqual(c.get(BASE+"users/").status_code, 403)
        self.assertEqual(self.post("brands/", {"name":"New"}, self.employee).status_code, 201)

    def test_customer_and_anonymous_cannot_manage(self):
        for endpoint in ["brands/", "reviews/", "permissions/", "users/", "images/upload/"]:
            self.assertEqual(self.as_user(self.customer).get(BASE+endpoint).status_code, 403)
            self.assertEqual(APIClient().get(BASE+endpoint).status_code, 401)

    def test_read_only_role_and_live_permission_revocation(self):
        c = self.as_user(self.reader)
        self.assertEqual(c.get(BASE+"products/").status_code, 200)
        self.assertEqual(c.patch(BASE+f"products/{self.product.pk}/", {"stock":9}, format="json").status_code, 403)
        self.assertEqual(c.get(BASE+"reviews/").status_code, 403)
        self.assertEqual(c.get("/api/accounts/profile/").data["role"], "Employee")
        self.role.permissions.clear()
        self.assertEqual(c.get(BASE+"products/").status_code, 403)

    def test_brand_crud_and_referenced_delete(self):
        c = self.admin_client()
        r = self.post("brands/", {"name":"Second"})
        self.assertEqual(r.status_code, 201, r.data)
        pk = r.data["id"]
        self.assertEqual(c.patch(BASE+f"brands/{pk}/", {"name":"Updated"}, format="json").status_code, 200)
        self.assertEqual(c.delete(BASE+f"brands/{pk}/").status_code, 204)
        self.assertEqual(c.delete(BASE+f"brands/{self.brand.pk}/").status_code, 409)
        self.assertEqual(c.patch(BASE+f"brands/{self.brand.pk}/", {"is_active":False}, format="json").status_code, 200)
        self.assertEqual(APIClient().get("/api/products/P1/").status_code, 404)

    def test_category_slug_parent_and_cycle(self):
        c = self.admin_client()
        child = self.post("categories/", {"name":"Child", "slug":"child", "parent":self.cat.pk})
        self.assertEqual(child.status_code, 201, child.data)
        self.assertEqual(self.post("categories/", {"name":"Duplicate slug", "slug":"child"}).status_code, 400)
        self.assertEqual(self.post("categories/", {"name":"Auto slug"}).status_code, 201)
        self.assertEqual(c.patch(BASE+f"categories/{self.cat.pk}/", {"parent":child.data["id"]}, format="json").status_code, 400)
        self.assertEqual(c.patch(BASE+f"categories/{self.cat.pk}/", {"parent":self.cat.pk}, format="json").status_code, 400)
        self.assertEqual(c.delete(BASE+f"categories/{self.cat.pk}/").status_code, 409)
        self.assertEqual(c.delete(BASE+f"categories/{child.data['id']}/").status_code, 204)

    def test_soft_delete_preserves_order_and_review(self):
        order = Order.objects.create(user=self.customer, receiver_name="Buyer", phone="0912345678", address="HCM", total_amount=100)
        OrderItem.objects.create(order=order, product=self.product, product_sku="P1", product_name="P1", unit_price=100, quantity=1)
        c = self.admin_client()
        self.assertEqual(c.delete(BASE+f"products/{self.product.pk}/").status_code, 204)
        self.product.refresh_from_db()
        self.assertFalse(self.product.is_active)
        self.assertTrue(order.items.exists())
        self.assertTrue(ProductReview.objects.filter(pk=self.review.pk).exists())
        self.assertEqual(c.delete(BASE+f"product-models/{self.model.pk}/").status_code, 204)
        self.assertTrue(Product.objects.filter(pk=self.product.pk).exists())

    def test_attribute_option_and_values_show_in_public_specs(self):
        r = self.post("attributes/", {"name":"Màu", "kind":"option"})
        self.assertEqual(r.status_code, 201, r.data)
        a = r.data["id"]
        r = self.post("attribute-options/", {"attribute":a,"value":"Đen"})
        self.assertEqual(r.status_code, 201, r.data)
        opt = r.data["id"]
        r = self.post("attribute-values/", {"product":self.product.pk,"attribute":a,"option":opt,"text_value":""})
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual(APIClient().get("/api/products/P1/").data["specs"]["Màu"], "Đen")
        self.assertEqual(APIClient().get("/api/products/P1/").data["specs"]["RAM"], "16 GB")
        self.assertEqual(self.post("attribute-values/", {"product":self.product.pk,"attribute":a,"option":opt}).status_code,400)
        self.assertEqual(self.admin_client().delete(BASE+f"attribute-options/{opt}/").status_code,409)
        self.assertEqual(self.admin_client().patch(BASE+f"attributes/{a}/", {"kind":"text"},format="json").status_code,400)

    def test_cross_attribute_mismatch_and_free_text(self):
        a = Attribute.objects.create(name="Màu",kind="option")
        b = Attribute.objects.create(name="Vỏ",kind="option")
        t = Attribute.objects.create(name="Chất liệu",kind="text")
        opt = AttributeOption.objects.create(attribute=b,value="Nhôm")
        for attrs in [{"attribute":a.pk,"option":opt.pk}, {"attribute":t.pk,"option":opt.pk,"text_value":"x"}, {"attribute":a.pk,"text_value":"x"}, {"attribute":t.pk,"text_value":""}]:
            r = self.post("attribute-values/", {"product":self.product.pk,**attrs})
            self.assertEqual(r.status_code,400,r.data)
        self.assertEqual(self.post("attribute-options/",{"attribute":t.pk,"value":"X"}).status_code,400)
        self.assertEqual(self.post("attribute-values/", {"product":self.product.pk,"attribute":t.pk,"text_value":"Nhựa"}).status_code,201)
        self.assertEqual(APIClient().get("/api/products/P1/").data["specs"]["Chất liệu"],"Nhựa")
        self.assertEqual(self.admin_client().patch(BASE+f"attribute-options/{opt.pk}/",{"attribute":a.pk},format="json").status_code,400)

    def test_review_moderation_and_delete(self):
        c = self.as_user(self.employee)
        url = BASE+f"reviews/{self.review.pk}/"
        self.assertEqual(c.patch(url,{"status":"Approved"},format="json").status_code,200)
        self.review.refresh_from_db(); self.assertEqual(self.review.status,"Approved")
        self.assertEqual(c.patch(url,{"status":"bad"},format="json").status_code,400)
        self.assertEqual(c.delete(url).status_code,204)
        self.assertFalse(ProductReview.objects.filter(pk=self.review.pk).exists())

    def test_role_create_assignment_permission_edit_and_delete(self):
        c = self.admin_client()
        r = self.post("roles/", {"name":"Reviewer", "permissions":["reviews.manage"]})
        self.assertEqual(r.status_code,201,r.data)
        role_id,name = r.data["id"],r.data["name"]
        self.assertEqual(name,"Staff: Reviewer")
        url = BASE+f"users/{self.reader.pk}/"
        self.assertEqual(c.patch(url,{"roles":[name]},format="json").status_code,200)
        reader = self.as_user(self.reader)
        self.assertEqual(reader.get(BASE+"reviews/").status_code,200)
        self.assertEqual(reader.get(BASE+"products/").status_code,403)
        self.assertEqual(c.delete(BASE+f"roles/{role_id}/").status_code,409)
        self.assertEqual(c.patch(BASE+f"roles/{role_id}/",{"permissions":["catalog.write"]},format="json").status_code,200)
        self.assertEqual(reader.get(BASE+"products/").status_code,200)
        self.assertEqual(reader.get(BASE+"reviews/").status_code,403)
        self.assertEqual(c.patch(url,{"roles":[]},format="json").status_code,200)
        self.assertEqual(c.delete(BASE+f"roles/{role_id}/").status_code,204)

    def test_no_escalation_and_protected_superuser(self):
        c = self.admin_client()
        self.assertEqual(self.post("roles/",{"name":"Escalate","permissions":["roles.manage"]}).status_code,400)
        self.assertEqual(self.post("users/",{"username":"extraadmin","password":"Valid9!TestSecret","role":"Admin"}).status_code,400)
        self.assertEqual(c.patch(BASE+f"users/{self.admin.pk}/",{"is_active":False},format="json").status_code,403)
        self.assertEqual(c.delete(BASE+f"users/{self.admin.pk}/").status_code,403)
        url = BASE+f"users/{self.reader.pk}/"
        self.assertEqual(c.patch(url,{"roles":["Customer","Employee"]},format="json").status_code,400)
        self.assertEqual(c.patch(url,{"roles":["Admin"]},format="json").status_code,400)
        self.assertEqual(c.patch(url,{"roles":["Missing"]},format="json").status_code,400)
        self.assertEqual(c.delete(BASE+f"roles/{Group.objects.get(name='Employee').pk}/").status_code,403)

    def test_delegated_customer_manager_cannot_manage_staff_or_assign_roles(self):
        self.role.permissions.set([permission_rows()["accounts.write"]])
        c = self.as_user(self.reader)
        r = c.get(BASE+"users/")
        self.assertEqual(r.status_code,200)
        self.assertEqual([row["username"] for row in r.data],["buyer"])
        self.assertEqual(c.patch(BASE+f"users/{self.customer.pk}/",{"first_name":"New"},format="json").status_code,200)
        self.assertEqual(c.patch(BASE+f"users/{self.customer.pk}/",{"roles":["Employee"]},format="json").status_code,403)
        self.assertEqual(c.patch(BASE+f"users/{self.employee.pk}/",{"is_active":False},format="json").status_code,403)
        self.assertEqual(self.post("users/",{"username":"newstaff","password":"Valid9!TestSecret","role":"Employee"},self.reader).status_code,403)
        self.assertFalse(self.reader.has_perm("auth.change_user"))

    def test_admin_user_create_edit_and_boolean(self):
        r = self.post("users/",{"username":"newstaff","password":"Valid9!TestSecret","role":"Employee"})
        self.assertEqual(r.status_code,201,r.data)
        u = User.objects.get(pk=r.data["id"])
        self.assertTrue(u.check_password("Valid9!TestSecret"))
        c = self.admin_client()
        self.assertEqual(c.patch(BASE+f"users/{u.pk}/",{"is_active":"false"},format="json").status_code,200)
        u.refresh_from_db(); self.assertFalse(u.is_active)
        self.assertEqual(c.patch(BASE+f"users/{u.pk}/",{"is_active":"bad"},format="json").status_code,400)

    def test_stale_product_form_does_not_overwrite_stock(self):
        c = self.admin_client(); path = BASE+f"products/{self.product.pk}/"
        version = c.get(path).data["updated_at"]
        self.assertEqual(c.patch(path,{"stock":4,"expected_updated_at":version},format="json").status_code,200)
        self.assertEqual(c.patch(path,{"stock":5,"name":"stale","expected_updated_at":version},format="json").status_code,409)
        self.product.refresh_from_db(); self.assertEqual(self.product.stock,4)

    def image(self):
        stream = BytesIO(); Image.new("RGB",(8,8)).save(stream,format="PNG")
        return SimpleUploadedFile("test.png",stream.getvalue(),content_type="image/png")

    @patch("accounts.image_upload.upload_image",return_value={"secure_url":"https://res.cloudinary.com/test/image/upload/test.png","public_id":"test"})
    def test_upload_validates_file_and_permission(self, mock):
        path=BASE+"images/upload/"
        self.assertEqual(self.as_user(self.reader).post(path,{"image":self.image()},format="multipart").status_code,403)
        self.assertEqual(self.as_user(self.customer).post(path,{"image":self.image()},format="multipart").status_code,403)
        c = self.as_user(self.employee)
        self.assertEqual(c.post(path,{"image":SimpleUploadedFile("x.png",b"invalid")},format="multipart").status_code,400)
        self.assertEqual(c.post(path,{"image":SimpleUploadedFile("x.png",b"x"*(5*1024*1024+1))},format="multipart").status_code,400)
        r=c.post(path,{"image":self.image()},format="multipart")
        self.assertEqual(r.status_code,201,r.data); self.assertEqual(mock.call_count,1)
        self.assertEqual(r.data["public_id"],"test")

    @patch("accounts.image_upload.upload_image",side_effect=ImageUnavailable())
    def test_upload_failure_does_not_modify_catalog(self,mock):
        r=self.admin_client().post(BASE+"images/upload/",{"image":self.image()},format="multipart")
        self.assertEqual(r.status_code,503)
        self.product.refresh_from_db(); self.assertEqual(self.product.image_urls,[])

    @patch.dict("os.environ", {"CLOUDINARY_CLOUD_NAME":"", "CLOUDINARY_API_KEY":"", "CLOUDINARY_API_SECRET":""})
    def test_cloudinary_missing_credentials_returns_503(self):
        r=self.admin_client().post(BASE+"images/upload/",{"image":self.image()},format="multipart")
        self.assertEqual(r.status_code,503,r.data)
        self.assertIn("Cloudinary",str(r.data))

    def test_product_api_rejects_negative_price(self):
        response=self.admin_client().patch(BASE+f"products/{self.product.pk}/",{"price":-1},format="json")
        self.assertEqual(response.status_code,400)
        self.product.refresh_from_db(); self.assertEqual(self.product.price,100)

    def test_database_enforces_option_attribute_match_even_outside_api(self):
        a = Attribute.objects.create(name="A", kind="option")
        b = Attribute.objects.create(name="B", kind="option")
        option = AttributeOption.objects.create(attribute=b,value="Black")
        with self.assertRaises(IntegrityError), transaction.atomic():
            ProductAttributeValue.objects.create(product=self.product,attribute=a,option=option)
        entry = ProductAttributeValue.objects.create(product=self.product,attribute=b,option=option)
        with self.assertRaises(IntegrityError), transaction.atomic():
            ProductAttributeValue.objects.filter(pk=entry.pk).update(attribute=a)
        with self.assertRaises(IntegrityError), transaction.atomic():
            AttributeOption.objects.filter(pk=option.pk).update(attribute=a)
