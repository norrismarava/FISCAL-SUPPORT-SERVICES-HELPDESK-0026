from rest_framework import serializers

from .models import ReportSchedule, RoutingRule


class RoutingRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoutingRule
        fields = [
            'id',
            'name',
            'rule_type',
            'match_value',
            'preferred_technician_ids',
            'strategy',
            'applies_to',
            'priority',
            'is_active',
            'created_by',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['created_by', 'created_at', 'updated_at']


class ReportScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReportSchedule
        fields = [
            'id',
            'name',
            'interval',
            'recipients',
            'include_fields',
            'filters',
            'is_active',
            'last_sent_at',
            'created_by',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['last_sent_at', 'created_by', 'created_at', 'updated_at']
