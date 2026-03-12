"""
Workflow automation engine.
Evaluates all active WorkflowRules for a given trigger_event against a ticket
and applies matching actions.
"""

import logging
from django.db import transaction

logger = logging.getLogger(__name__)


def _check_condition(ticket, condition: dict) -> bool:
    field = condition.get('field', '')
    operator = condition.get('operator', 'equals')
    value = str(condition.get('value', '')).strip().lower()

    # Resolve field value from ticket
    field_map = {
        'status': lambda t: t.status or '',
        'priority': lambda t: t.priority or '',
        'service_type': lambda t: (t.service_type.name if t.service_type else ''),
        'assigned_to': lambda t: str(t.assigned_to_id or ''),
        'subject': lambda t: t.subject or '',
        'company_name': lambda t: t.company_name or '',
        'region': lambda t: t.region or '',
    }
    resolver = field_map.get(field)
    if resolver is None:
        return False

    actual = str(resolver(ticket)).strip().lower()

    if operator == 'equals':
        return actual == value
    if operator == 'not_equals':
        return actual != value
    if operator == 'contains':
        return value in actual
    if operator == 'not_contains':
        return value not in actual
    if operator == 'is_empty':
        return not actual
    if operator == 'is_not_empty':
        return bool(actual)
    return False


def _apply_action(ticket, action: dict, actor=None) -> str:
    """Apply a single action dict to the ticket. Returns description string."""
    from tickets.models import Tag
    from users.models import User, Notification

    action_type = action.get('type', '')
    value = action.get('value', '')

    if action_type == 'set_priority':
        ticket.priority = value
        ticket.save(update_fields=['priority', 'updated_at'])
        return f'Priority set to {value}'

    if action_type == 'set_status':
        ticket.status = value
        ticket.save(update_fields=['status', 'updated_at'])
        return f'Status set to {value}'

    if action_type == 'assign_to':
        try:
            user = User.objects.get(pk=value)
            ticket.assigned_to = user
            ticket.save(update_fields=['assigned_to', 'updated_at'])
            return f'Assigned to {user.get_full_name() or user.username}'
        except User.DoesNotExist:
            return f'Assign failed: user {value} not found'

    if action_type == 'add_tag':
        try:
            tag = Tag.objects.get(pk=value)
            ticket.tags.add(tag)
            return f'Tag "{tag.name}" added'
        except Tag.DoesNotExist:
            return f'Tag {value} not found'

    if action_type == 'remove_tag':
        try:
            tag = Tag.objects.get(pk=value)
            ticket.tags.remove(tag)
            return f'Tag "{tag.name}" removed'
        except Tag.DoesNotExist:
            return f'Tag {value} not found'

    if action_type == 'send_notification':
        recipients = User.objects.filter(role__in=['admin', 'manager'])
        if ticket.assigned_to:
            recipients = recipients | User.objects.filter(pk=ticket.assigned_to_id)
        for user in recipients.distinct():
            Notification.objects.create(
                user=user,
                title=f'Workflow Alert – #{ticket.ticket_number or ticket.ticket_id}',
                message=value or f'Automated workflow triggered on ticket {ticket.ticket_number or ticket.ticket_id}.',
                category='workflow',
                link=f'/tickets/{ticket.id}',
            )
        return f'Notification sent: {value}'

    if action_type == 'close_ticket':
        ticket.status = 'closed'
        ticket.save(update_fields=['status', 'updated_at'])
        return 'Ticket closed by workflow'

    return f'Unknown action type: {action_type}'


@transaction.atomic
def process_workflow_rules(ticket, trigger_event: str, actor=None):
    """
    Evaluate all active rules matching trigger_event, in order.
    Logs each execution. Respects stop_on_match.
    """
    from .models import WorkflowRule, WorkflowExecution

    rules = WorkflowRule.objects.filter(
        trigger_event=trigger_event,
        is_active=True,
    ).order_by('run_order', 'created_at')

    for rule in rules:
        # Evaluate all conditions (AND logic)
        conditions = rule.conditions or []
        try:
            matched = all(_check_condition(ticket, c) for c in conditions) if conditions else True
        except Exception as exc:
            logger.exception('Condition eval error on rule %s: %s', rule.id, exc)
            WorkflowExecution.objects.create(
                rule=rule,
                ticket=ticket,
                trigger_event=trigger_event,
                result='error',
                error_detail=str(exc),
            )
            continue

        if not matched:
            WorkflowExecution.objects.create(
                rule=rule,
                ticket=ticket,
                trigger_event=trigger_event,
                result='skipped',
            )
            continue

        # Apply all actions
        applied = []
        error_detail = ''
        try:
            for action in (rule.actions or []):
                desc = _apply_action(ticket, action, actor=actor)
                applied.append(desc)
        except Exception as exc:
            logger.exception('Action apply error on rule %s: %s', rule.id, exc)
            error_detail = str(exc)

        WorkflowExecution.objects.create(
            rule=rule,
            ticket=ticket,
            trigger_event=trigger_event,
            result='matched' if not error_detail else 'error',
            actions_applied=applied,
            error_detail=error_detail,
        )

        if rule.stop_on_match:
            break
