from django.contrib import admin
from .models import Quotation


@admin.register(Quotation)
class QuotationAdmin(admin.ModelAdmin):
    list_display = ['reference', 'client_name', 'currency', 'total_amount', 'status', 'created_at']
    list_filter = ['status', 'currency']
    search_fields = ['reference', 'client_name', 'client_email']
    readonly_fields = ['created_at', 'updated_at', 'sent_at']
