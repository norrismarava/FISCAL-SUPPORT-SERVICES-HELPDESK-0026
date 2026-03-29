"""
Assignment engine — skills-based routing, VIP priority, per-agent caps, on-duty filter.

Resolution order for ticket assignment:
  1. VIP tickets → account manager first, then skills-matched technician
  2. Skills-based → technicians whose skills[] overlap the ticket's required skills
  3. Preferred IDs → honour explicit preferred_user_ids list
  4. Strategy     → round_robin (last_assigned earliest) or least_load (fewest open items)
  5. Global fallback → any available technician
"""

from django.conf import settings
from django.db.models import Count, F, IntegerField, Q, Value, Max
from django.db.models.functions import Coalesce
from notifications.utils import notify_emails

from users.models import User


ACTIVE_TICKET_STATUSES = ('pending', 'open', 'reopened')
ACTIVE_JOB_STATUSES = ('pending', 'assigned', 'in_progress')


# ── Threshold helpers (per-agent cap overrides global setting) ────────────────

def get_ticket_threshold():
    return int(getattr(settings, 'AUTO_ASSIGN_MAX_OPEN_TICKETS', 7))


def get_job_threshold():
    return int(getattr(settings, 'AUTO_ASSIGN_MAX_OPEN_JOBS', 4))


def get_active_load_threshold():
    return int(getattr(settings, 'AUTO_ASSIGN_MAX_ACTIVE_LOAD', 4))


def _effective_ticket_cap(technician):
    """Return the per-agent ticket cap, falling back to global setting."""
    cap = getattr(technician, 'max_tickets', None)
    return int(cap) if cap is not None else get_ticket_threshold()


def _effective_job_cap(technician):
    cap = getattr(technician, 'max_jobs', None)
    return int(cap) if cap is not None else get_job_threshold()


# ── Base workload queryset ────────────────────────────────────────────────────

def technician_workloads(include_off_duty=False):
    """
    Annotates every active technician with:
      open_ticket_count, open_job_count, active_load, last_ticket_assigned_at.

    By default, filters out agents who are off-duty (is_on_duty=False).
    Pass include_off_duty=True for reporting purposes only.
    """
    qs = User.objects.filter(role='technician', is_active=True, is_activated=True)
    if not include_off_duty:
        qs = qs.filter(is_on_duty=True)

    return (
        qs
        .annotate(
            open_ticket_count=Count(
                'assigned_tickets',
                filter=Q(assigned_tickets__status__in=ACTIVE_TICKET_STATUSES),
                distinct=True,
            ),
            open_job_count=Count(
                'assigned_jobs',
                filter=Q(assigned_jobs__status__in=ACTIVE_JOB_STATUSES),
                distinct=True,
            ),
            last_ticket_assigned_at=Max('assigned_tickets__created_at'),
        )
        .annotate(
            active_load=Coalesce(F('open_ticket_count'), Value(0), output_field=IntegerField())
            + Coalesce(F('open_job_count'), Value(0), output_field=IntegerField())
        )
    )


# ── Availability checks ───────────────────────────────────────────────────────

def technician_is_available(technician, threshold=None):
    threshold = threshold if threshold is not None else get_active_load_threshold()
    tech = technician_workloads().filter(id=technician.id).first()
    if not tech:
        return False
    return tech.active_load < threshold


def technician_is_available_for_ticket(technician, threshold=None):
    tech = technician_workloads().filter(id=technician.id).first()
    if not tech:
        return False
    cap = threshold if threshold is not None else _effective_ticket_cap(technician)
    return tech.open_ticket_count < cap and tech.active_load < get_active_load_threshold()


def technician_is_available_for_job(technician, threshold=None):
    tech = technician_workloads().filter(id=technician.id).first()
    if not tech:
        return False
    cap = threshold if threshold is not None else _effective_job_cap(technician)
    return tech.open_job_count < cap and tech.active_load < get_active_load_threshold()


# ── Skills-based candidate filtering ─────────────────────────────────────────

def _filter_by_skills(qs, required_skills):
    """
    Filter a technician queryset to those who have at least one matching skill.
    required_skills: list[str] from triage classify_ticket()['suggested_skills']
    Falls back to full qs if no skill matches are found.
    """
    if not required_skills:
        return qs
    # PostgreSQL JSON containment: skills field is JSONField (list)
    # We check if any element in required_skills appears in the user's skills list
    skill_filter = Q()
    for skill in required_skills:
        skill_filter |= Q(skills__contains=skill)
    skilled_qs = qs.filter(skill_filter)
    return skilled_qs if skilled_qs.exists() else qs


# ── Overload helpers ──────────────────────────────────────────────────────────

def get_overloaded_technicians(ticket_threshold=None, job_threshold=None, active_threshold=None):
    ticket_threshold = ticket_threshold if ticket_threshold is not None else get_ticket_threshold()
    job_threshold = job_threshold if job_threshold is not None else get_job_threshold()
    active_threshold = active_threshold if active_threshold is not None else get_active_load_threshold()
    return technician_workloads(include_off_duty=True).filter(
        Q(open_ticket_count__gte=ticket_threshold)
        | Q(open_job_count__gte=job_threshold)
        | Q(active_load__gte=active_threshold)
    )


def get_overload_notification_recipients():
    recipients = set(
        User.objects.filter(role__in=['admin', 'accounts'], is_active=True)
        .exclude(email='')
        .values_list('email', flat=True)
    )
    extras = getattr(settings, 'OVERLOAD_NOTIFICATION_RECIPIENTS', []) or []
    recipients.update([email for email in extras if email])
    return sorted(recipients)


def send_overload_notification(technicians, context='Assignment'):
    tech_list = list(technicians)
    if not tech_list:
        return
    recipients = get_overload_notification_recipients()
    if not recipients:
        return

    lines = [
        f'{context} alert: technician workload threshold exceeded.',
        '',
        f'Configured limits: jobs={get_job_threshold()}, tickets={get_ticket_threshold()}, combined={get_active_load_threshold()}',
        '',
        'Technician load:',
    ]
    for tech in tech_list:
        lines.append(
            f"- {tech.get_full_name() or tech.username}: jobs={tech.open_job_count}, "
            f"tickets={tech.open_ticket_count}, on_duty={getattr(tech, 'is_on_duty', True)}"
        )

    notify_emails(
        recipients,
        title='FSS Helpdesk Overload Alert',
        message='\n'.join(lines),
        channels=getattr(settings, 'OVERLOAD_NOTIFICATION_CHANNELS', None),
    )


# ── Primary selection functions ───────────────────────────────────────────────

def select_available_technician_for_ticket(
    preferred_user_ids=None,
    threshold=None,
    strategy='least_load',
    required_skills=None,
    is_vip=False,
    account_manager_id=None,
    preferred_only=False,
):
    """
    Select the best available technician for a ticket.

    Priority order:
      1. VIP: account manager (if on-duty and under cap)
      2. Skills-matched preferred ids
      3. Skills-matched any technician
      4. Preferred ids without skills filter
      5. Any available technician
    """
    active_threshold = get_active_load_threshold()

    # Build base available queryset (respects is_on_duty, global caps)
    global_ticket_cap = threshold if threshold is not None else get_ticket_threshold()
    base_qs = technician_workloads().filter(
        open_ticket_count__lt=global_ticket_cap,
        active_load__lt=active_threshold,
    )

    order_fields = (
        ['last_ticket_assigned_at', 'open_ticket_count', 'open_job_count', 'active_load', 'id']
        if strategy == 'round_robin'
        else ['open_ticket_count', 'open_job_count', 'active_load', 'id']
    )

    # 1. VIP: try account manager first
    if is_vip and account_manager_id:
        am = base_qs.filter(id=account_manager_id).first()
        if am:
            return am

    # 2. Skills-matched preferred technicians
    if preferred_user_ids and required_skills:
        candidate = (
            _filter_by_skills(base_qs.filter(id__in=preferred_user_ids), required_skills)
            .order_by(*order_fields)
            .first()
        )
        if candidate:
            return candidate

    # 3. Skills-matched any technician
    if required_skills and not preferred_only:
        candidate = _filter_by_skills(base_qs, required_skills).order_by(*order_fields).first()
        if candidate:
            return candidate

    # 4. Preferred without skills filter
    if preferred_user_ids:
        candidate = base_qs.filter(id__in=preferred_user_ids).order_by(*order_fields).first()
        if candidate:
            return candidate
        if preferred_only:
            return None

    # 5. Any available
    if preferred_only:
        return None
    return base_qs.order_by(*order_fields).first()


def select_available_technician_for_job(
    preferred_user_ids=None,
    threshold=None,
    required_skills=None,
    preferred_only=False,
):
    active_threshold = get_active_load_threshold()
    global_job_cap = threshold if threshold is not None else get_job_threshold()

    base_qs = technician_workloads().filter(
        open_job_count__lt=global_job_cap,
        active_load__lt=active_threshold,
    )
    order_fields = ['open_job_count', 'open_ticket_count', 'active_load', 'id']

    if required_skills and not preferred_only:
        candidate = _filter_by_skills(base_qs, required_skills).order_by(*order_fields).first()
        if candidate:
            return candidate

    if preferred_user_ids:
        candidate = base_qs.filter(id__in=preferred_user_ids).order_by(*order_fields).first()
        if candidate:
            return candidate
        if preferred_only:
            return None

    if preferred_only:
        return None
    return base_qs.order_by(*order_fields).first()
