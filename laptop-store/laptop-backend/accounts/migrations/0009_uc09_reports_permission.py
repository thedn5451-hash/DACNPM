from django.db import migrations


def seed(apps, schema_editor):
    db = schema_editor.connection.alias
    ct, _ = apps.get_model('contenttypes', 'ContentType').objects.using(db).get_or_create(app_label='accounts', model='product')
    apps.get_model('auth', 'Permission').objects.using(db).get_or_create(content_type=ct, codename='rbac_reports_read', defaults={'name': 'Xem và xuất báo cáo UC09'})
    # No automatic grants to Employee or custom staff: financial access is explicit.


class Migration(migrations.Migration):
    dependencies = [('accounts', '0008_uc03_uc06_sales_payos')]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
