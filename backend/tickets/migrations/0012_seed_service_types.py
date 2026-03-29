from django.db import migrations


def seed_service_types(apps, schema_editor):
    ServiceType = apps.get_model('tickets', 'ServiceType')

    desired = [
        'License Renewal',
        'Fiscal Day Issue',
        'Invoices Not Found',
        'Invoice Printing Failure',
        'FDMS Software Issues',
        'Fiscal Device Setup',
        'Fiscal Device Configuration',
        'Fiscal Device Programming',
        'Software Update',
        'Billing Inquiry',
        'Technical Support',
        'ZIMRA Integration',
        'Other',
    ]

    for name in desired:
        obj, created = ServiceType.objects.get_or_create(name=name)
        if not obj.is_active:
            obj.is_active = True
            obj.save(update_fields=['is_active'])

    # Deactivate accidental reCAPTCHA/verification artifacts
    for st in ServiceType.objects.all():
        if (st.name or '').strip().lower().startswith('_verify'):
            if st.is_active:
                st.is_active = False
                st.save(update_fields=['is_active'])


def unseed_service_types(apps, schema_editor):
    # Keep existing data on reverse.
    pass


class Migration(migrations.Migration):
    dependencies = [
        ('tickets', '0011_tag_model_and_m2m'),
    ]

    operations = [
        migrations.RunPython(seed_service_types, unseed_service_types),
    ]
