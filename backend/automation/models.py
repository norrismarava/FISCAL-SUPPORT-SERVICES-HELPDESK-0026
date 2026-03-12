from django.db import models
from django.conf import settings


class WorkflowRule(models.Model):
    """
    A trigger → condition → action automation rule.

    trigger_event: the event that fires evaluation
    conditions: JSON list of {field, operator, value} dicts
    actions: JSON list of {type, value} dicts
    """

    TRIGGER_CHOICES = [
        ('ticket_created', 'Ticket Created'),
        ('ticket_status_changed', 'Ticket Status Changed'),
        ('ticket_assigned', 'Ticket Assigned'),
        ('ticket_unassigned', 'Ticket Unassigned'),
        ('ticket_priority_changed', 'Ticket Priority Changed'),
        ('comment_added', 'Comment Added'),
        ('sla_breached', 'SLA Breached'),
    ]

    CONDITION_FIELD_CHOICES = [
        ('status', 'Status'),
        ('priority', 'Priority'),
        ('service_type', 'Service Type'),
        ('assigned_to', 'Assigned To'),
        ('subject', 'Subject (contains)'),
        ('company_name', 'Company Name (contains)'),
        ('region', 'Region'),
    ]

    CONDITION_OPERATOR_CHOICES = [
        ('equals', 'Equals'),
        ('not_equals', 'Not Equals'),
        ('contains', 'Contains'),
        ('not_contains', 'Does Not Contain'),
        ('is_empty', 'Is Empty'),
        ('is_not_empty', 'Is Not Empty'),
    ]

    ACTION_TYPE_CHOICES = [
        ('set_priority', 'Set Priority'),
        ('set_status', 'Set Status'),
        ('assign_to', 'Assign To User'),
        ('add_tag', 'Add Tag'),
        ('remove_tag', 'Remove Tag'),
        ('send_notification', 'Send In-App Notification'),
        ('close_ticket', 'Close Ticket'),
    ]

    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    trigger_event = models.CharField(max_length=50, choices=TRIGGER_CHOICES)
    conditions = models.JSONField(default=list, blank=True)
    actions = models.JSONField(default=list)
    is_active = models.BooleanField(default=True)
    run_order = models.PositiveIntegerField(default=0)
    stop_on_match = models.BooleanField(
        default=False,
        help_text='Stop processing further rules if this one matches.'
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='created_workflow_rules',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['run_order', 'created_at']
        verbose_name = 'Workflow Rule'
        verbose_name_plural = 'Workflow Rules'

    def __str__(self):
        return f'{self.name} [{self.trigger_event}]'


class WorkflowExecution(models.Model):
    """Log of every rule execution against a ticket."""

    RESULT_CHOICES = [
        ('matched', 'Matched & Executed'),
        ('skipped', 'Conditions Not Met'),
        ('error', 'Execution Error'),
    ]

    rule = models.ForeignKey(
        WorkflowRule,
        on_delete=models.SET_NULL,
        null=True,
        related_name='executions',
    )
    ticket = models.ForeignKey(
        'tickets.SupportTicket',
        on_delete=models.CASCADE,
        related_name='workflow_executions',
    )
    trigger_event = models.CharField(max_length=50)
    result = models.CharField(max_length=20, choices=RESULT_CHOICES)
    actions_applied = models.JSONField(default=list)
    error_detail = models.TextField(blank=True)
    executed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-executed_at']
        verbose_name = 'Workflow Execution'
        verbose_name_plural = 'Workflow Executions'

    def __str__(self):
        return f'{self.rule} → ticket #{self.ticket_id} [{self.result}]'
