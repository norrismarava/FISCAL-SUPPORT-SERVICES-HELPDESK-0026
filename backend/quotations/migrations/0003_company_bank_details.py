from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('quotations', '0002_company_fields'),
    ]

    operations = [
        migrations.AddField(
            model_name='quotation',
            name='company_bank_details',
            field=models.TextField(blank=True, default=''),
        ),
    ]

