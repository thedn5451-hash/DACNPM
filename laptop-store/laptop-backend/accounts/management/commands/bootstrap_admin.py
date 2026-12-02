import os
import secrets

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction


class Command(BaseCommand):
    help = "Create a default administrator once, without resetting existing accounts."
    requires_migrations_checks = True

    def add_arguments(self, parser):
        parser.add_argument("--username", default="admin")

    def handle(self, *args, **options):
        User = get_user_model()
        username = options["username"].strip()
        candidate = User(username=username)
        try:
            User._meta.get_field("username").clean(username, candidate)
        except ValidationError as error:
            raise CommandError("; ".join(error.messages)) from error

        configured = os.environ.get("LAPTOPSTORE_ADMIN_PASSWORD")
        try:
            with transaction.atomic():
                existing = User.objects.filter(username=username).first()
                if existing is not None:
                    if existing.is_superuser and existing.is_staff and existing.is_active:
                        self.stdout.write(f"Admin '{username}' already exists. No changes made.")
                        return
                    raise CommandError(
                        f"Account '{username}' already exists but is not an active superuser. "
                        "No changes made. Choose a different --username or inspect the account."
                    )

                password = configured if configured is not None else secrets.token_urlsafe(24)
                try:
                    validate_password(password, user=candidate)
                except ValidationError as error:
                    raise CommandError("; ".join(error.messages)) from error

                User.objects.create_superuser(username=username, email="", password=password)
        except IntegrityError as error:
            raise CommandError("Could not create admin; check for a concurrent account creation.") from error

        self.stdout.write(self.style.SUCCESS(f"Admin '{username}' created successfully."))
        if configured is None:
            self.stdout.write(f"Initial password: {password}")
            self.stdout.write("Save it securely now; it will not be shown again. Change it after login.")
        else:
            self.stdout.write("Password set from LAPTOPSTORE_ADMIN_PASSWORD (not displayed).")
