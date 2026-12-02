import io
import os
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase
from rest_framework.test import APIClient


class BootstrapAdminTests(TestCase):
    def setUp(self):
        self.User = get_user_model()
        self.env = patch.dict(os.environ, {}, clear=False)
        self.env.start()
        self.addCleanup(self.env.stop)
        os.environ.pop("LAPTOPSTORE_ADMIN_PASSWORD", None)

    def run_command(self, **kwargs):
        output = io.StringIO()
        call_command("bootstrap_admin", stdout=output, **kwargs)
        return output.getvalue()

    def test_create_admin_and_jwt_login(self):
        output = self.run_command()
        password = output.split("Initial password: ", 1)[1].splitlines()[0]
        user = self.User.objects.get(username="admin")
        self.assertTrue(user.is_superuser and user.is_staff and user.is_active)
        self.assertTrue(user.check_password(password))
        self.assertNotEqual(user.password, password)
        client = APIClient()
        response = client.post("/api/accounts/token/", {"username": "admin", "password": password}, format="json")
        self.assertEqual(response.status_code, 200)
        client.credentials(HTTP_AUTHORIZATION="Bearer " + response.data["access"])
        self.assertEqual(client.get("/api/accounts/profile/").data["role"], "Admin")
        self.assertEqual(client.get("/api/accounts/admin/users/").status_code, 200)

    def test_rerun_preserves_password(self):
        self.run_command()
        old_hash = self.User.objects.get(username="admin").password
        output = self.run_command()
        self.assertIn("No changes made", output)
        self.assertNotIn("Initial password:", output)
        self.assertEqual(self.User.objects.get(username="admin").password, old_hash)
        self.assertEqual(self.User.objects.filter(username="admin").count(), 1)

    def test_existing_regular_user_is_not_promoted(self):
        user = self.User.objects.create_user(username="admin", password="local-test-password")
        with self.assertRaises(CommandError):
            self.run_command()
        user.refresh_from_db()
        self.assertFalse(user.is_superuser)
        self.assertTrue(user.check_password("local-test-password"))

    def test_explicit_password_is_not_printed(self):
        password = "Test-only-9x!v5bJ7m4"
        os.environ["LAPTOPSTORE_ADMIN_PASSWORD"] = password
        output = self.run_command()
        self.assertNotIn(password, output)
        self.assertTrue(self.User.objects.get(username="admin").check_password(password))

    def test_weak_configured_password_rejected(self):
        os.environ["LAPTOPSTORE_ADMIN_PASSWORD"] = "123"
        with self.assertRaises(CommandError):
            self.run_command()
        self.assertFalse(self.User.objects.filter(username="admin").exists())
