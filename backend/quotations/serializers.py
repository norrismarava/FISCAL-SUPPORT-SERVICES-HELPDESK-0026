from rest_framework import serializers
from django.core.validators import validate_email
from django.core.exceptions import ValidationError as DjangoValidationError
from .models import Quotation


class QuotationSerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()
    sent_by_name = serializers.SerializerMethodField()
    client_email = serializers.CharField(required=False, allow_blank=True, validators=[])

    class Meta:
        model = Quotation
        fields = [
            'id', 'reference', 'client_name', 'client_email', 'client_phone',
            'client_address', 'company_name', 'company_email', 'company_phone',
            'company_address', 'company_bank_details', 'currency', 'vat_rate', 'subtotal', 'vat_amount',
            'total_amount', 'line_items', 'notes', 'terms', 'status',
            'valid_until', 'sent_at', 'sent_by', 'sent_by_name', 'created_by', 'created_by_name',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['created_by', 'sent_at', 'sent_by', 'created_at', 'updated_at']

    def get_created_by_name(self, obj):
        if obj.created_by:
            return f'{obj.created_by.first_name} {obj.created_by.last_name}'.strip() or obj.created_by.username
        return None

    def get_sent_by_name(self, obj):
        if obj.sent_by:
            return f'{obj.sent_by.first_name} {obj.sent_by.last_name}'.strip() or obj.sent_by.username
        return None

    def validate_client_email(self, value):
        if not value:
            return ''
        raw = str(value).replace(';', ',').replace('\n', ',').replace('\t', ',')
        parts = [p.strip() for p in raw.split(',') if p.strip()]
        if not parts:
            return ''
        for email in parts:
            try:
                validate_email(email)
            except DjangoValidationError:
                raise serializers.ValidationError(f'Invalid email address: {email}')
        # Store as normalized comma-separated string
        return ', '.join(parts)
