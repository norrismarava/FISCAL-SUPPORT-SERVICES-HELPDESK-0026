from rest_framework import serializers
from .models import Quotation


class QuotationSerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Quotation
        fields = [
            'id', 'reference', 'client_name', 'client_email', 'client_phone',
            'client_address', 'currency', 'vat_rate', 'subtotal', 'vat_amount',
            'total_amount', 'line_items', 'notes', 'terms', 'status',
            'valid_until', 'sent_at', 'created_by', 'created_by_name',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['created_by', 'sent_at', 'created_at', 'updated_at']

    def get_created_by_name(self, obj):
        if obj.created_by:
            return f'{obj.created_by.first_name} {obj.created_by.last_name}'.strip() or obj.created_by.username
        return None
