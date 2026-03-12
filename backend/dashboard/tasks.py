from datetime import timedelta

from celery import shared_task
from django.utils import timezone
from django.conf import settings
import logging

from .models import ReportSchedule
from .reporting import send_report

logger = logging.getLogger(__name__)


def _is_due(schedule, now):
    if not schedule.last_sent_at:
        return True

    delta = now - schedule.last_sent_at
    if schedule.interval == 'hourly':
        return delta >= timedelta(hours=1)
    if schedule.interval == 'daily':
        return delta >= timedelta(days=1)
    if schedule.interval == 'monthly':
        return delta >= timedelta(days=30)
    if schedule.interval == 'quarterly':
        return delta >= timedelta(days=90)
    if schedule.interval == 'yearly':
        return delta >= timedelta(days=365)
    return False


@shared_task
def process_report_schedules():
    now = timezone.now()
    schedules = ReportSchedule.objects.filter(is_active=True)
    sent_count = 0

    for schedule in schedules:
        if not _is_due(schedule, now):
            continue

        send_report(
            interval=schedule.interval,
            recipients=schedule.recipients or None,
            include_fields=schedule.include_fields or None,
            filters=schedule.filters or None,
        )
        schedule.last_sent_at = now
        schedule.save(update_fields=['last_sent_at', 'updated_at'])
        sent_count += 1

    return {'sent_count': sent_count}


@shared_task
def send_report_now(schedule_id):
    schedule = ReportSchedule.objects.filter(id=schedule_id, is_active=True).first()
    if not schedule:
        return {'sent': False}

    send_report(
        interval=schedule.interval,
        recipients=schedule.recipients or None,
        include_fields=schedule.include_fields or None,
        filters=schedule.filters or None,
    )
    schedule.last_sent_at = timezone.now()
    schedule.save(update_fields=['last_sent_at', 'updated_at'])
    return {'sent': True, 'schedule_id': schedule_id}


@shared_task
def escalate_sla_breaches():
    """
    Scans open tickets and jobs for SLA breaches / near-breaches and
    creates in-app notifications + optionally sends alert emails.
    Runs every 15 minutes via Celery Beat.
    """
    from django.db.utils import OperationalError, ProgrammingError
    from django.core.mail import send_mail

    now = timezone.now()
    escalated_tickets = 0
    escalated_jobs = 0

    try:
        from tickets.models import SupportTicket
        from users.models import Notification

        breach_window = now + timedelta(hours=2)

        at_risk = SupportTicket.objects.filter(
            status__in=['pending', 'open', 'reopened'],
            sla_deadline__isnull=False,
            sla_deadline__lte=breach_window,
        ).select_related('assigned_to', 'created_by')

        for ticket in at_risk:
            diff_h = (ticket.sla_deadline - now).total_seconds() / 3600

            if diff_h < 0:
                level = 'SLA BREACHED'
                notif_type = 'sla_breach'
            elif diff_h < 1:
                level = 'SLA CRITICAL (< 1h)'
                notif_type = 'sla_warning'
            else:
                level = 'SLA AT RISK (< 2h)'
                notif_type = 'sla_warning'

            recipients = []
            if ticket.assigned_to:
                recipients.append(ticket.assigned_to)
            if ticket.created_by and ticket.created_by not in recipients:
                recipients.append(ticket.created_by)

            for recipient in recipients:
                Notification.objects.get_or_create(
                    user=recipient,
                    notification_type=notif_type,
                    object_id=ticket.id,
                    defaults={
                        'message': f'[{level}] Ticket #{ticket.ticket_number}: "{ticket.subject}" – deadline {ticket.sla_deadline.strftime("%Y-%m-%d %H:%M")}',
                        'is_read': False,
                    }
                )

            escalated_tickets += 1

    except (OperationalError, ProgrammingError, ImportError) as e:
        logger.warning('SLA ticket escalation skipped: %s', str(e))

    try:
        from callogs.models import CallLog
        from users.models import Notification

        urgent_jobs = CallLog.objects.filter(
            status__in=['pending', 'assigned'],
            job_type='emergency',
            created_at__lte=now - timedelta(hours=4),
        ).select_related('assigned_to')

        for job in urgent_jobs:
            recipients = []
            if job.assigned_to:
                recipients.append(job.assigned_to)

            for recipient in recipients:
                Notification.objects.get_or_create(
                    user=recipient,
                    notification_type='sla_warning',
                    object_id=job.id,
                    defaults={
                        'message': f'[EMERGENCY JOB OVERDUE] Job {job.job_number or f"#{job.id}"} for {job.customer_name} has been pending for over 4 hours.',
                        'is_read': False,
                    }
                )

            escalated_jobs += 1

    except (OperationalError, ProgrammingError, ImportError) as e:
        logger.warning('SLA job escalation skipped: %s', str(e))

    return {'escalated_tickets': escalated_tickets, 'escalated_jobs': escalated_jobs}
