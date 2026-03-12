from rest_framework import serializers
from .models import WorkflowRule, WorkflowExecution


class WorkflowRuleSerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()
    execution_count = serializers.SerializerMethodField()

    class Meta:
        model = WorkflowRule
        fields = [
            'id', 'name', 'description', 'trigger_event',
            'conditions', 'actions', 'is_active', 'run_order',
            'stop_on_match', 'created_by', 'created_by_name',
            'execution_count', 'created_at', 'updated_at',
        ]
        read_only_fields = ['created_by', 'created_at', 'updated_at']

    def get_created_by_name(self, obj):
        if obj.created_by:
            return obj.created_by.get_full_name() or obj.created_by.username
        return None

    def get_execution_count(self, obj):
        return obj.executions.count()


class WorkflowExecutionSerializer(serializers.ModelSerializer):
    rule_name = serializers.CharField(source='rule.name', read_only=True)
    ticket_number = serializers.CharField(source='ticket.ticket_number', read_only=True)

    class Meta:
        model = WorkflowExecution
        fields = [
            'id', 'rule', 'rule_name', 'ticket', 'ticket_number',
            'trigger_event', 'result', 'actions_applied',
            'error_detail', 'executed_at',
        ]
        read_only_fields = fields
