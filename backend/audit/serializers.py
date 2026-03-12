from rest_framework import serializers
from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = [
            'id', 'object_type', 'object_id', 'object_repr',
            'action', 'field_name', 'old_value', 'new_value', 'extra_data',
            'user', 'user_repr', 'ip_address', 'timestamp',
        ]
        read_only_fields = fields
