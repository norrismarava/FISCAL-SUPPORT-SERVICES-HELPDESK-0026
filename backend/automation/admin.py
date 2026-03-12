from django.contrib import admin
from .models import WorkflowRule, WorkflowExecution


@admin.register(WorkflowRule)
class WorkflowRuleAdmin(admin.ModelAdmin):
    list_display = ['name', 'trigger_event', 'is_active', 'run_order', 'stop_on_match', 'created_at']
    list_filter = ['trigger_event', 'is_active']
    search_fields = ['name', 'description']
    readonly_fields = ['created_at', 'updated_at']
    ordering = ['run_order', 'created_at']


@admin.register(WorkflowExecution)
class WorkflowExecutionAdmin(admin.ModelAdmin):
    list_display = ['rule', 'ticket', 'trigger_event', 'result', 'executed_at']
    list_filter = ['trigger_event', 'result']
    readonly_fields = ['rule', 'ticket', 'trigger_event', 'result', 'actions_applied', 'error_detail', 'executed_at']
    ordering = ['-executed_at']
