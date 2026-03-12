"""
Auto-audit signals.
Hooks into post_save / pre_save for SupportTicket, CallLog, and Quotation
to produce immutable AuditLog entries automatically.
"""
from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from django.db.utils import OperationalError, ProgrammingError

# ── Watched ticket fields ────────────────────────────────────────────────────
TICKET_WATCHED = ['status', 'priority', 'assigned_to_id', 'sla_deadline', 'category']
JOB_WATCHED    = ['status', 'assigned_to_id', 'amount_charged', 'billed_hours']
QUOT_WATCHED   = ['status', 'total_amount', 'client_name']


def _get_old(sender, instance_pk, fields):
    """Fetch previous field values from the DB."""
    try:
        old = sender.objects.filter(pk=instance_pk).values(*fields).first()
        return old or {}
    except Exception:
        return {}


def _user_repr(user):
    if user is None:
        return 'System'
    return f'{user.first_name} {user.last_name}'.strip() or user.username


# ─────────────────────────────────────────────────────────────────────────────
#  SupportTicket
# ─────────────────────────────────────────────────────────────────────────────
try:
    from tickets.models import SupportTicket
    from audit.models import AuditLog

    @receiver(pre_save, sender=SupportTicket, dispatch_uid='audit_ticket_pre_save')
    def ticket_pre_save(sender, instance, **kwargs):
        if instance.pk:
            instance._audit_old = _get_old(sender, instance.pk, TICKET_WATCHED)
        else:
            instance._audit_old = {}

    @receiver(post_save, sender=SupportTicket, dispatch_uid='audit_ticket_post_save')
    def ticket_post_save(sender, instance, created, **kwargs):
        try:
            user = getattr(instance, '_audit_user', None)
            obj_repr = getattr(instance, 'ticket_number', '') or f'Ticket #{instance.pk}'

            if created:
                AuditLog.log(
                    object_type='ticket',
                    object_id=instance.pk,
                    object_repr=obj_repr,
                    action='create',
                    user=user,
                    extra_data={'subject': instance.subject, 'priority': instance.priority},
                )
                return

            old = getattr(instance, '_audit_old', {})
            for field in TICKET_WATCHED:
                new_val = getattr(instance, field, None)
                old_val = old.get(field)
                if str(old_val) != str(new_val):
                    action = 'status_change' if field == 'status' else \
                             'assign' if field == 'assigned_to_id' else 'update'
                    AuditLog.log(
                        object_type='ticket',
                        object_id=instance.pk,
                        object_repr=obj_repr,
                        action=action,
                        field_name=field,
                        old_value=old_val,
                        new_value=new_val,
                        user=user,
                    )
        except Exception:
            pass

except (ImportError, OperationalError, ProgrammingError):
    pass


# ─────────────────────────────────────────────────────────────────────────────
#  CallLog (Jobs)
# ─────────────────────────────────────────────────────────────────────────────
try:
    from callogs.models import CallLog

    @receiver(pre_save, sender=CallLog, dispatch_uid='audit_job_pre_save')
    def job_pre_save(sender, instance, **kwargs):
        if instance.pk:
            instance._audit_old = _get_old(sender, instance.pk, JOB_WATCHED)
        else:
            instance._audit_old = {}

    @receiver(post_save, sender=CallLog, dispatch_uid='audit_job_post_save')
    def job_post_save(sender, instance, created, **kwargs):
        try:
            from audit.models import AuditLog
            user = getattr(instance, '_audit_user', None)
            obj_repr = getattr(instance, 'job_number', '') or f'Job #{instance.pk}'

            if created:
                AuditLog.log(
                    object_type='job',
                    object_id=instance.pk,
                    object_repr=obj_repr,
                    action='create',
                    user=user,
                    extra_data={'customer': instance.customer_name, 'fault_type': getattr(instance, 'fault_type', '')},
                )
                return

            old = getattr(instance, '_audit_old', {})
            for field in JOB_WATCHED:
                new_val = getattr(instance, field, None)
                old_val = old.get(field)
                if str(old_val) != str(new_val):
                    action = 'status_change' if field == 'status' else \
                             'assign' if field == 'assigned_to_id' else \
                             'complete' if field in ('amount_charged', 'billed_hours') else 'update'
                    AuditLog.log(
                        object_type='job',
                        object_id=instance.pk,
                        object_repr=obj_repr,
                        action=action,
                        field_name=field,
                        old_value=old_val,
                        new_value=new_val,
                        user=user,
                    )
        except Exception:
            pass

except (ImportError, OperationalError, ProgrammingError):
    pass


# ─────────────────────────────────────────────────────────────────────────────
#  Quotation
# ─────────────────────────────────────────────────────────────────────────────
try:
    from quotations.models import Quotation

    @receiver(pre_save, sender=Quotation, dispatch_uid='audit_quotation_pre_save')
    def quotation_pre_save(sender, instance, **kwargs):
        if instance.pk:
            instance._audit_old = _get_old(sender, instance.pk, QUOT_WATCHED)
        else:
            instance._audit_old = {}

    @receiver(post_save, sender=Quotation, dispatch_uid='audit_quotation_post_save')
    def quotation_post_save(sender, instance, created, **kwargs):
        try:
            from audit.models import AuditLog
            user = getattr(instance, '_audit_user', None)
            obj_repr = instance.reference or f'Quotation #{instance.pk}'

            if created:
                AuditLog.log(
                    object_type='quotation',
                    object_id=instance.pk,
                    object_repr=obj_repr,
                    action='create',
                    user=user,
                    extra_data={'client': instance.client_name, 'total': str(instance.total_amount)},
                )
                return

            old = getattr(instance, '_audit_old', {})
            for field in QUOT_WATCHED:
                new_val = getattr(instance, field, None)
                old_val = old.get(field)
                if str(old_val) != str(new_val):
                    action = 'status_change' if field == 'status' else 'update'
                    AuditLog.log(
                        object_type='quotation',
                        object_id=instance.pk,
                        object_repr=obj_repr,
                        action=action,
                        field_name=field,
                        old_value=old_val,
                        new_value=new_val,
                        user=user,
                    )
        except Exception:
            pass

except (ImportError, OperationalError, ProgrammingError):
    pass
