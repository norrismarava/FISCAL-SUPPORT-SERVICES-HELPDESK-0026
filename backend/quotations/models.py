from django.conf import settings
from django.db import models


class Quotation(models.Model):
    STATUS_CHOICES = [
        ('draft', 'Draft'),
        ('sent', 'Sent'),
        ('accepted', 'Accepted'),
        ('rejected', 'Rejected'),
        ('expired', 'Expired'),
    ]
    CURRENCY_CHOICES = [
        ('USD', 'USD'),
        ('ZWG', 'ZWG'),
        ('ZAR', 'ZAR'),
        ('EUR', 'EUR'),
        ('GBP', 'GBP'),
    ]

    reference = models.CharField(max_length=50, blank=True)
    client_name = models.CharField(max_length=200)
    client_email = models.EmailField(blank=True)
    client_phone = models.CharField(max_length=50, blank=True)
    client_address = models.TextField(blank=True)
    company_name = models.CharField(max_length=200, blank=True, default='')
    company_email = models.EmailField(blank=True, default='')
    company_phone = models.CharField(max_length=50, blank=True, default='')
    company_address = models.TextField(blank=True, default='')
    company_bank_details = models.TextField(blank=True, default='')

    currency = models.CharField(max_length=10, choices=CURRENCY_CHOICES, default='USD')
    vat_rate = models.DecimalField(max_digits=5, decimal_places=2, default=15.0)
    subtotal = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    vat_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=14, decimal_places=2, default=0)

    line_items = models.JSONField(default=list)
    notes = models.TextField(blank=True)
    terms = models.TextField(blank=True)

    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='draft')
    valid_until = models.DateField(null=True, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    sent_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='sent_quotations',
    )

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='created_quotations',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.reference or f"QT-{self.id}"} – {self.client_name}'
