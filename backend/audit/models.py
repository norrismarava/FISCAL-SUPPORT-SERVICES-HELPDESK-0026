from django.conf import settings
from django.db import models


class AuditLog(models.Model):
    ACTION_CHOICES = [
        ('create', 'Created'),
        ('update', 'Updated'),
        ('delete', 'Deleted'),
        ('status_change', 'Status Changed'),
        ('assign', 'Assigned'),
        ('comment', 'Comment Added'),
        ('complete', 'Completed'),
        ('reopen', 'Reopened'),
        ('escalate', 'Escalated'),
        ('merge', 'Merged'),
        ('split', 'Split'),
        ('send', 'Sent'),
        ('approve', 'Approved'),
        ('reject', 'Rejected'),
        ('login', 'Login'),
        ('logout', 'Logout'),
        ('export', 'Exported'),
        ('view_sensitive', 'Viewed Sensitive Data'),
    ]

    OBJECT_TYPE_CHOICES = [
        ('ticket', 'Ticket'),
        ('job', 'Job'),
        ('quotation', 'Quotation'),
        ('user', 'User'),
        ('report', 'Report'),
        ('routing_rule', 'Routing Rule'),
    ]

    object_type = models.CharField(max_length=50, choices=OBJECT_TYPE_CHOICES, db_index=True)
    object_id = models.PositiveIntegerField(db_index=True)
    object_repr = models.CharField(max_length=255, blank=True)

    action = models.CharField(max_length=30, choices=ACTION_CHOICES, db_index=True)
    field_name = models.CharField(max_length=100, blank=True)
    old_value = models.TextField(blank=True, null=True)
    new_value = models.TextField(blank=True, null=True)
    extra_data = models.JSONField(default=dict, blank=True)

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='audit_logs',
    )
    user_repr = models.CharField(max_length=200, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.TextField(blank=True)

    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-timestamp']
        indexes = [
            models.Index(fields=['object_type', 'object_id']),
            models.Index(fields=['user', 'timestamp']),
        ]

    def __str__(self):
        return f'[{self.timestamp:%Y-%m-%d %H:%M}] {self.user_repr} {self.action} {self.object_type} #{self.object_id}'

    @classmethod
    def log(cls, *, object_type, object_id, object_repr='', action, user=None,
            field_name='', old_value=None, new_value=None, extra_data=None,
            ip_address=None, user_agent=''):
        user_repr = ''
        if user:
            user_repr = f'{user.first_name} {user.last_name}'.strip() or user.username
        return cls.objects.create(
            object_type=object_type,
            object_id=object_id,
            object_repr=object_repr,
            action=action,
            field_name=field_name,
            old_value=str(old_value) if old_value is not None else None,
            new_value=str(new_value) if new_value is not None else None,
            extra_data=extra_data or {},
            user=user,
            user_repr=user_repr,
            ip_address=ip_address,
            user_agent=user_agent,
        )
