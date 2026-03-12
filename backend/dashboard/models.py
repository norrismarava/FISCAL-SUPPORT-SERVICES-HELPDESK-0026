from django.conf import settings
from django.db import models


class RoutingRule(models.Model):
    RULE_TYPE_CHOICES = [
        ('customer', 'Customer Name'),
        ('fault_type', 'Fault Type (Job)'),
        ('service_type', 'Service Type (Ticket)'),
        ('region', 'Region / Area'),
        ('keyword', 'Keyword'),
        ('priority', 'Priority'),
    ]
    STRATEGY_CHOICES = [
        ('least_load', 'Least Load'),
        ('round_robin', 'Round Robin'),
        ('preferred_only', 'Preferred Technicians Only'),
    ]
    APPLIES_TO_CHOICES = [
        ('both', 'Tickets & Jobs'),
        ('ticket', 'Tickets Only'),
        ('job', 'Jobs Only'),
    ]

    name = models.CharField(max_length=150)
    rule_type = models.CharField(max_length=30, choices=RULE_TYPE_CHOICES, default='customer')
    match_value = models.CharField(max_length=255)
    preferred_technician_ids = models.JSONField(default=list, blank=True)
    strategy = models.CharField(max_length=30, choices=STRATEGY_CHOICES, default='least_load')
    applies_to = models.CharField(max_length=10, choices=APPLIES_TO_CHOICES, default='both')
    priority = models.PositiveSmallIntegerField(default=10, help_text='Lower = evaluated first')
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='created_routing_rules',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['priority', 'name']

    def __str__(self):
        return f'{self.name} (priority={self.priority})'


class ReportSchedule(models.Model):
    INTERVAL_CHOICES = (
        ('hourly', 'Hourly'),
        ('daily', 'Daily'),
        ('monthly', 'Monthly'),
        ('quarterly', 'Quarterly'),
        ('yearly', 'Yearly'),
    )

    name = models.CharField(max_length=120, unique=True)
    interval = models.CharField(max_length=20, choices=INTERVAL_CHOICES, default='daily')
    recipients = models.JSONField(default=list, blank=True)
    include_fields = models.JSONField(default=list, blank=True)
    filters = models.JSONField(default=dict, blank=True)
    is_active = models.BooleanField(default=True)
    last_sent_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='created_report_schedules'
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'{self.name} ({self.interval})'

    class Meta:
        ordering = ['name']
