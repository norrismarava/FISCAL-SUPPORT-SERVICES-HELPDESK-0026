from rest_framework import viewsets, generics, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_date
from django.core.mail import send_mail
from django.conf import settings
import uuid

from users.models import User, Notification
from dashboard.models import RoutingRule
from users.workitems import get_or_create_client_for_email, sync_ticket_work_item
try:
    from backend.email_utils import render_client_email
except ModuleNotFoundError:
    from email_utils import render_client_email
from notifications.utils import notify_users
from helpdesk_backend.assignment import (
    select_available_technician_for_ticket,
    get_overloaded_technicians,
    send_overload_notification,
    technician_is_available_for_ticket,
)
from .backlog import (
    enqueue_ticket,
    clear_ticket_backlog,
    assign_waiting_ticket_to_technician,
)
from .triage import classify_ticket
from automation.engine import process_workflow_rules

from .models import (
    ServiceType, SupportTicket, TicketComment, TicketAttachment, CannedResponse, TicketAuditLog, Tag
)
from .serializers import (
    ServiceTypeSerializer, SupportTicketListSerializer, SupportTicketDetailSerializer,
    PublicTicketSubmissionSerializer, AuthenticatedTicketCreateSerializer,
    TicketUpdateSerializer, TicketCommentSerializer, TicketAttachmentSerializer,
    CannedResponseSerializer, PublicTicketStatusSerializer, TagSerializer
)


DEFAULT_SLA_HOURS = {
    'low': 72,
    'medium': 24,
    'high': 8,
    'urgent': 4,
}
ACTIVE_TICKET_STATUSES = ('pending', 'open', 'reopened')


def _normalize_text(value):
    return (value or '').strip().lower()


def _split_csv(value):
    if isinstance(value, str):
        return [item.strip() for item in value.split(',') if item.strip()]
    if isinstance(value, (list, tuple, set)):
        return [str(item).strip() for item in value if str(item).strip()]
    return []


def _match_contains(haystack, needle):
    needle = _normalize_text(needle)
    return bool(needle and needle in _normalize_text(haystack))


def _calculate_sla_due_at(priority):
    config = getattr(settings, 'SLA_HOURS_BY_PRIORITY', {}) or {}
    hours = config.get(priority, DEFAULT_SLA_HOURS.get(priority, DEFAULT_SLA_HOURS['medium']))
    try:
        hours = float(hours)
    except (TypeError, ValueError):
        hours = float(DEFAULT_SLA_HOURS['medium'])
    return timezone.now() + timezone.timedelta(hours=hours)


def _update_sla_state(ticket):
    changed_fields = []
    if not ticket.sla_due_at:
        ticket.sla_due_at = _calculate_sla_due_at(ticket.priority)
        changed_fields.append('sla_due_at')

    if ticket.status == 'solved':
        if ticket.sla_breached_at:
            ticket.sla_breached_at = None
            changed_fields.append('sla_breached_at')
    elif ticket.sla_due_at and timezone.now() > ticket.sla_due_at and not ticket.sla_breached_at:
        ticket.sla_breached_at = timezone.now()
        changed_fields.append('sla_breached_at')

    if changed_fields:
        changed_fields.append('updated_at')
        ticket.save(update_fields=list(set(changed_fields)))


def _log_ticket_event(ticket, event_type, description, user=None, metadata=None):
    TicketAuditLog.objects.create(
        ticket=ticket,
        user=user if getattr(user, 'is_authenticated', False) else None,
        event_type=event_type,
        description=description,
        metadata=metadata or {},
    )


def _create_in_app_notifications(recipients, title, message, link='', category='system'):
    notifications = [
        Notification(
            recipient=recipient,
            title=title,
            message=message,
            category=category,
            link=link or '',
        )
        for recipient in recipients
    ]
    if notifications:
        Notification.objects.bulk_create(notifications)


def _extract_preferred_usernames(ticket):
    """
    Supports:
    - legacy mapping: {"support": ["tech1", "tech2"]}
    - rule mapping:
      {
        "customer": {"acme": ["tech1"]},
        "fault_type": {"support": ["tech2"]},
        "region": {"harare": ["tech3"]},
        "keyword": {"zimra": ["tech4"]}
      }
    """
    rules = getattr(settings, 'AUTO_ASSIGN_TICKET_RULES', {}) or {}
    usernames = []

    # Legacy flat service-type map
    service_name = _normalize_text(getattr(ticket.service_type, 'name', ''))
    if isinstance(rules, dict) and service_name:
        legacy_hits = rules.get(service_name)
        if isinstance(legacy_hits, list):
            usernames.extend(_split_csv(legacy_hits))

    if not isinstance(rules, dict):
        return list(dict.fromkeys(usernames))

    customer_sections = rules.get('customer', {}) or {}
    fault_sections = rules.get('fault_type', {}) or {}
    region_sections = rules.get('region', {}) or {}
    keyword_sections = rules.get('keyword', {}) or {}

    customer_blob = ' '.join([
        ticket.company_name or '',
        ticket.email or '',
        ticket.contact_person or '',
    ])
    ticket_text = ' '.join([ticket.subject or '', ticket.message or ''])
    region_text = ticket.region or ''

    if isinstance(customer_sections, dict):
        for customer_key, mapped in customer_sections.items():
            if _match_contains(customer_blob, customer_key):
                usernames.extend(_split_csv(mapped))

    if isinstance(fault_sections, dict):
        for fault_key, mapped in fault_sections.items():
            if _match_contains(service_name, fault_key):
                usernames.extend(_split_csv(mapped))

    if isinstance(region_sections, dict):
        for region_key, mapped in region_sections.items():
            if _match_contains(region_text, region_key):
                usernames.extend(_split_csv(mapped))

    if isinstance(keyword_sections, dict):
        for keyword, mapped in keyword_sections.items():
            if _match_contains(ticket_text, keyword):
                usernames.extend(_split_csv(mapped))

    return list(dict.fromkeys(usernames))


def _resolve_preferred_technician_ids(usernames):
    if not usernames:
        return []
    return list(
        User.objects.filter(
            username__in=usernames,
            role='technician',
            is_active=True,
        ).values_list('id', flat=True)
    )


def _coerce_id_list(values):
    cleaned = []
    for raw in values or []:
        try:
            cleaned.append(int(raw))
        except (TypeError, ValueError):
            continue
    return cleaned


def _routing_rule_matches_ticket(rule, ticket):
    match_value = _normalize_text(rule.match_value)
    if not match_value:
        return False

    if rule.rule_type == 'customer':
        blob = ' '.join([ticket.company_name or '', ticket.email or '', ticket.contact_person or ''])
        return _match_contains(blob, match_value)
    if rule.rule_type == 'service_type':
        service_name = _normalize_text(getattr(ticket.service_type, 'name', ''))
        return _match_contains(service_name, match_value)
    if rule.rule_type == 'region':
        return _match_contains(ticket.region or '', match_value)
    if rule.rule_type == 'keyword':
        ticket_text = ' '.join([ticket.subject or '', ticket.message or ''])
        return _match_contains(ticket_text, match_value)
    if rule.rule_type == 'priority':
        return _normalize_text(ticket.priority) == match_value
    return False


def _resolve_routing_rule_for_ticket(ticket):
    rules = (
        RoutingRule.objects
        .filter(is_active=True)
        .filter(Q(applies_to='both') | Q(applies_to='ticket'))
        .order_by('priority', 'id')
    )
    for rule in rules:
        if _routing_rule_matches_ticket(rule, ticket):
            preferred_ids = _coerce_id_list(rule.preferred_technician_ids)
            preferred_only = rule.strategy == 'preferred_only'
            strategy = rule.strategy if rule.strategy in ['least_load', 'round_robin'] else None
            return rule, preferred_ids, strategy, preferred_only
    return None, [], None, False


class ServiceTypeViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Public endpoint for service types
    """
    queryset = ServiceType.objects.filter(is_active=True).exclude(name__istartswith='_verify')
    serializer_class = ServiceTypeSerializer
    permission_classes = (AllowAny,)


class CannedResponseViewSet(viewsets.ModelViewSet):
    queryset = CannedResponse.objects.all()
    serializer_class = CannedResponseSerializer
    permission_classes = (IsAuthenticated,)
    filter_backends = [SearchFilter, OrderingFilter]
    search_fields = ['title', 'content', 'category']
    ordering_fields = ['title', 'created_at', 'updated_at']
    ordering = ['title']

    def get_queryset(self):
        qs = CannedResponse.objects.all()
        user = self.request.user
        if user.role == 'user':
            qs = qs.filter(is_active=True)
        return qs

    def perform_create(self, serializer):
        if self.request.user.role not in ['admin', 'manager', 'technician', 'accounts']:
            raise PermissionDenied('You are not allowed to create canned responses.')
        serializer.save(created_by=self.request.user)


class PublicTicketSubmissionView(generics.CreateAPIView):
    """
    Public ticket submission endpoint (unauthenticated users)
    Includes reCAPTCHA validation and rate limiting
    """
    permission_classes = (AllowAny,)
    serializer_class = PublicTicketSubmissionSerializer

    def _auto_assign_ticket(self, ticket, triage=None, client=None):
        triage = triage or {}
        required_skills = triage.get('suggested_skills') or []
        vip_hint = bool(triage.get('vip_hint'))
        client = client or getattr(ticket, 'client', None)
        is_vip = vip_hint or bool(getattr(client, 'is_vip', False))
        account_manager_id = getattr(client, 'account_manager_id', None)

        preferred_usernames = _extract_preferred_usernames(ticket)
        preferred_ids = set(_resolve_preferred_technician_ids(preferred_usernames))

        rule, rule_ids, rule_strategy, preferred_only = _resolve_routing_rule_for_ticket(ticket)
        preferred_ids.update(rule_ids)

        strategy = rule_strategy or getattr(settings, 'AUTO_ASSIGN_TICKET_STRATEGY', 'round_robin')
        technician = select_available_technician_for_ticket(
            preferred_user_ids=list(preferred_ids),
            strategy=strategy,
            required_skills=required_skills,
            is_vip=is_vip,
            account_manager_id=account_manager_id,
            preferred_only=preferred_only,
        )
        if technician:
            ticket.assigned_to = technician
            ticket.status = 'open'
            ticket.save(update_fields=['assigned_to', 'status', 'updated_at'])
            clear_ticket_backlog(ticket)
            _log_ticket_event(
                ticket=ticket,
                event_type='auto_assigned',
                description=f'Auto-assigned to {technician.get_full_name() or technician.username}',
                metadata={
                    'technician_id': technician.id,
                    'strategy': strategy,
                    'preferred_only': preferred_only,
                    'routing_rule_id': rule.id if rule else None,
                    'required_skills': required_skills,
                    'vip': is_vip,
                },
            )
            notify_users(
                [technician],
                title=f'Ticket Assigned - #{ticket.ticket_number or ticket.ticket_id}',
                message=(
                    f'Hello {technician.get_full_name() or technician.username},\n\n'
                    f'A support ticket has been auto-assigned to you.\n\n'
                    f'Ticket ID: {ticket.ticket_number or ticket.ticket_id}\n'
                    f'Company: {ticket.company_name}\n'
                    f'Service Type: {ticket.service_type.name if ticket.service_type else "N/A"}\n'
                    f'Priority: {ticket.get_priority_display()}\n\n'
                    f'Best regards,\nFSSHELPDESK Team'
                ),
                link=f'/tickets/{ticket.id}',
                category='ticket_assignment',
                channels=getattr(settings, 'ASSIGNMENT_NOTIFICATION_CHANNELS', None),
            )
        else:
            ticket.status = 'unassigned'
            ticket.save(update_fields=['status', 'updated_at'])
            enqueue_ticket(ticket, reason='threshold_full' if not preferred_only else 'routing_rule_no_match')
            unassigned_note = (
                'Ticket left unassigned because routing rule restricted assignment.'
                if preferred_only
                else 'Ticket left unassigned because all technicians are at threshold.'
            )
            _log_ticket_event(
                ticket=ticket,
                event_type='updated',
                description=unassigned_note,
                metadata={
                    'strategy': strategy,
                    'preferred_only': preferred_only,
                    'routing_rule_id': rule.id if rule else None,
                    'required_skills': required_skills,
                    'vip': is_vip,
                },
            )
            send_overload_notification(
                get_overloaded_technicians(),
                context='Ticket auto-assignment'
            )
        return technician
    
    def perform_create(self, serializer):
        ticket = serializer.save()

        # AI triage: auto-classify priority on public submissions
        triage = classify_ticket(ticket.subject or '', ticket.message or '')
        if triage['suggested_priority'] != 'medium' and ticket.priority == 'medium':
            ticket.priority = triage['suggested_priority']
            ticket.save(update_fields=['priority', 'updated_at'])

        client = get_or_create_client_for_email(
            email=ticket.email,
            full_name=ticket.contact_person or ticket.company_name,
            phone=ticket.phone,
            address=ticket.address,
            company_name=ticket.company_name,
        )
        if client and ticket.client_id != client.id:
            ticket.client = client
            ticket.save(update_fields=['client', 'updated_at'])

        _update_sla_state(ticket)
        _log_ticket_event(
            ticket=ticket,
            event_type='created',
            description='Ticket created via public submission.',
            metadata={'public_submission': True, 'triage': triage},
        )
        assigned_technician = self._auto_assign_ticket(ticket, triage=triage, client=client)
        
        # Send confirmation email to customer
        subject = f'Ticket Submitted - #{ticket.ticket_number or ticket.ticket_id}'
        greeting = f'Hello {ticket.company_name or ticket.contact_person or "there"}'
        details = [
            {'label': 'Ticket ID', 'value': ticket.ticket_number or ticket.ticket_id},
            {'label': 'Service Type', 'value': ticket.service_type.name if ticket.service_type else 'N/A'},
            {'label': 'Priority', 'value': ticket.get_priority_display()},
            {'label': 'Status', 'value': ticket.get_status_display()},
        ]
        html_message, plain_message = render_client_email(
            title='Support Ticket Submitted',
            greeting=greeting,
            intro='We have received your support request and created a ticket for you.',
            details=details,
            cta_label='Track Ticket',
            cta_url=f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')}/portal#check",
            note='Use your ticket reference and email address to track progress from the public portal.',
        )
        send_mail(
            subject=subject,
            message=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[ticket.email],
            fail_silently=True,
            html_message=html_message or None,
        )
        
        # Notify admins and technicians
        staff = User.objects.filter(
            role__in=['admin', 'technician'],
            is_active=True
        )
        staff_emails = [user.email for user in staff]
        
        if staff_emails:
            send_mail(
                subject=f'New Support Ticket - #{ticket.ticket_number or ticket.ticket_id}',
                message=f'A new support ticket has been submitted.\n\n'
                        f'Company: {ticket.company_name}\n'
                        f'Email: {ticket.email}\n'
                        f'Service Type: {ticket.service_type.name}\n'
                        f'Message: {ticket.message}\n\n'
                        f'Assignment: {assigned_technician.get_full_name() if assigned_technician else "Unassigned (all technicians are at workload threshold)"}\n\n'
                        f'Please review and assign this ticket.',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=staff_emails,
                fail_silently=True,
            )

        notify_users(
            staff,
            title=f'New Ticket - {ticket.ticket_number or ticket.ticket_id}',
            message=f'Public ticket received: {ticket.subject or "No subject"}',
            link=f'/tickets/{ticket.id}',
            category='ticket',
            channels=getattr(settings, 'STAFF_NOTIFICATION_CHANNELS', None),
        )

        sync_ticket_work_item(ticket)
        
        return ticket


class PublicTicketStatusView(generics.GenericAPIView):
    """
    Public ticket status lookup and CSAT submission by ticket reference + email.
    """
    permission_classes = (AllowAny,)
    serializer_class = PublicTicketStatusSerializer

    def _resolve_ticket(self, request):
        ref = (request.query_params.get('ticket_ref') or request.data.get('ticket_ref') or '').strip()
        email = (request.query_params.get('email') or request.data.get('email') or '').strip().lower()
        if not ref or not email:
            return None, Response(
                {'error': 'ticket_ref and email are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        queryset = SupportTicket.objects.filter(email__iexact=email)
        ticket = queryset.filter(ticket_number__iexact=ref).first()
        if not ticket:
            try:
                ref_uuid = uuid.UUID(ref)
            except (ValueError, TypeError):
                ref_uuid = None
            if ref_uuid:
                ticket = queryset.filter(ticket_id=ref_uuid).first()
        if not ticket:
            return None, Response(
                {'error': 'No ticket found for the provided reference and email.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return ticket, None

    def get(self, request, *args, **kwargs):
        ticket, error_response = self._resolve_ticket(request)
        if error_response:
            return error_response
        serializer = self.get_serializer(ticket, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request, *args, **kwargs):
        """
        Public CSAT submission:
        - thumbs: up/down (optional quick mode)
        - score: 1..5 (optional explicit score, overrides thumbs)
        """
        ticket, error_response = self._resolve_ticket(request)
        if error_response:
            return error_response
        if ticket.status != 'solved':
            return Response(
                {'error': 'CSAT can only be submitted after a ticket is solved.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        thumbs = (request.data.get('thumbs') or '').strip().lower()
        score = request.data.get('score')
        feedback = (request.data.get('feedback') or '').strip()

        if score in [None, ''] and thumbs in ['up', 'down']:
            score = 5 if thumbs == 'up' else 1
        try:
            score = int(score)
        except (TypeError, ValueError):
            return Response({'error': 'Score must be between 1 and 5.'}, status=status.HTTP_400_BAD_REQUEST)
        if score < 1 or score > 5:
            return Response({'error': 'Score must be between 1 and 5.'}, status=status.HTTP_400_BAD_REQUEST)

        ticket.csat_score = score
        ticket.csat_feedback = feedback
        ticket.csat_submitted_at = timezone.now()
        ticket.save(update_fields=['csat_score', 'csat_feedback', 'csat_submitted_at', 'updated_at'])

        _log_ticket_event(
            ticket=ticket,
            user=None,
            event_type='updated',
            description='Public CSAT feedback submitted.',
            metadata={'score': score, 'public': True},
        )

        serializer = self.get_serializer(ticket, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)


class SupportTicketViewSet(viewsets.ModelViewSet):
    """
    CRUD operations for support tickets (authenticated users)
    """
    permission_classes = (IsAuthenticated,)
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = {
        'status': ['exact'],
        'priority': ['exact'],
        'service_type': ['exact'],
        'assigned_to': ['exact', 'isnull'],
        'tags': ['exact'],
        'created_at': ['date__gte', 'date__lte'],
    }
    search_fields = [
        'ticket_id',
        'ticket_number',
        'company_name',
        'email',
        'subject',
        'message',
        'service_type__name',
        'assigned_to__first_name',
        'assigned_to__last_name',
        'assigned_to__username',
    ]
    ordering_fields = ['created_at', 'updated_at', 'priority']
    ordering = ['-created_at']

    def _auto_assign_ticket(self, ticket, originator=None, triage=None, client=None):
        triage = triage or {}
        required_skills = triage.get('suggested_skills') or []
        vip_hint = bool(triage.get('vip_hint'))
        client = client or getattr(ticket, 'client', None)
        is_vip = vip_hint or bool(getattr(client, 'is_vip', False))
        account_manager_id = getattr(client, 'account_manager_id', None)

        preferred_usernames = _extract_preferred_usernames(ticket)
        preferred_ids = set(_resolve_preferred_technician_ids(preferred_usernames))

        rule, rule_ids, rule_strategy, preferred_only = _resolve_routing_rule_for_ticket(ticket)
        preferred_ids.update(rule_ids)

        strategy = rule_strategy or getattr(settings, 'AUTO_ASSIGN_TICKET_STRATEGY', 'round_robin')

        technician = select_available_technician_for_ticket(
            preferred_user_ids=list(preferred_ids),
            strategy=strategy,
            required_skills=required_skills,
            is_vip=is_vip,
            account_manager_id=account_manager_id,
            preferred_only=preferred_only,
        )
        if technician:
            ticket.assigned_to = technician
            ticket.status = 'open'
            ticket.save(update_fields=['assigned_to', 'status', 'updated_at'])
            clear_ticket_backlog(ticket)
            _log_ticket_event(
                ticket=ticket,
                user=originator,
                event_type='auto_assigned',
                description=f'Auto-assigned to {technician.get_full_name() or technician.username}',
                metadata={
                    'technician_id': technician.id,
                    'strategy': strategy,
                    'preferred_only': preferred_only,
                    'routing_rule_id': rule.id if rule else None,
                    'required_skills': required_skills,
                    'vip': is_vip,
                },
            )
            notify_users(
                [technician],
                title=f'Ticket Assigned - #{ticket.ticket_number or ticket.ticket_id}',
                message=(
                    f'Hello {technician.get_full_name() or technician.username},\n\n'
                    f'A support ticket has been auto-assigned to you.\n\n'
                    f'Ticket ID: {ticket.ticket_number or ticket.ticket_id}\n'
                    f'Company: {ticket.company_name}\n'
                    f'Service Type: {ticket.service_type.name if ticket.service_type else "N/A"}\n'
                    f'Priority: {ticket.get_priority_display()}\n\n'
                    f'Best regards,\nFSSHELPDESK Team'
                ),
                link=f'/tickets/{ticket.id}',
                category='ticket_assignment',
                channels=getattr(settings, 'ASSIGNMENT_NOTIFICATION_CHANNELS', None),
            )
            return technician

        ticket.status = 'unassigned'
        ticket.save(update_fields=['status', 'updated_at'])
        enqueue_ticket(ticket, reason='threshold_full' if not preferred_only else 'routing_rule_no_match')
        unassigned_note = (
            'Ticket left unassigned because routing rule restricted assignment.'
            if preferred_only
            else 'Ticket left unassigned because all technicians are at threshold.'
        )
        _log_ticket_event(
            ticket=ticket,
            user=originator,
            event_type='updated',
            description=unassigned_note,
            metadata={
                'strategy': strategy,
                'preferred_only': preferred_only,
                'routing_rule_id': rule.id if rule else None,
                'required_skills': required_skills,
                'vip': is_vip,
            },
        )
        send_overload_notification(
            get_overloaded_technicians(),
            context='Ticket auto-assignment'
        )
        return None
    
    def get_queryset(self):
        user = self.request.user
        
        # Admins, managers, and accounts see all tickets
        if user.role in ['admin', 'manager', 'accounts']:
            return SupportTicket.objects.all()
        
        # Technicians can view all tickets (read-only for non-assigned enforced on mutation endpoints).
        elif user.role == 'technician':
            return SupportTicket.objects.all()
        
        # Regular users see only their tickets
        return SupportTicket.objects.filter(user=user)
    
    def get_serializer_class(self):
        if self.action == 'list':
            return SupportTicketListSerializer
        elif self.action == 'create':
            return AuthenticatedTicketCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return TicketUpdateSerializer
        return SupportTicketDetailSerializer

    def _apply_ticket_search(self, queryset, raw_search):
        """
        Tokenized search for ticket lists across id/reference, client details,
        content, service type, and assigned technician names.
        """
        terms = [term for term in (raw_search or '').strip().split() if term]
        if not terms:
            return queryset

        for term in terms:
            queryset = queryset.filter(
                Q(ticket_id__icontains=term)
                | Q(ticket_number__icontains=term)
                | Q(company_name__icontains=term)
                | Q(email__icontains=term)
                | Q(subject__icontains=term)
                | Q(message__icontains=term)
                | Q(service_type__name__icontains=term)
                | Q(assigned_to__first_name__icontains=term)
                | Q(assigned_to__last_name__icontains=term)
                | Q(assigned_to__username__icontains=term)
            )
        return queryset.distinct()
    
    def perform_create(self, serializer):
        if self.request.user.role == 'technician':
            raise PermissionDenied('Technicians are not allowed to create new tickets.')

        ticket = serializer.save()

        # AI triage: auto-classify priority when submitted at default 'medium'
        triage = classify_ticket(ticket.subject or '', ticket.message or '')
        if triage['suggested_priority'] != 'medium' and ticket.priority == 'medium':
            ticket.priority = triage['suggested_priority']
            ticket.save(update_fields=['priority', 'updated_at'])
        if triage['triage_notes']:
            _log_ticket_event(
                ticket=ticket,
                user=self.request.user,
                event_type='updated',
                description='AI triage classification: ' + ' '.join(triage['triage_notes']),
                metadata={'triage': triage},
            )

        # Fire workflow automation rules
        try:
            process_workflow_rules(ticket, 'ticket_created', actor=self.request.user)
        except Exception:
            pass

        client = get_or_create_client_for_email(
            email=ticket.email,
            full_name=ticket.contact_person or ticket.company_name,
            phone=ticket.phone,
            address=ticket.address,
            company_name=ticket.company_name,
            user=ticket.user if getattr(ticket.user, 'role', None) == 'user' else None,
        )
        if client and ticket.client_id != client.id:
            ticket.client = client
            ticket.save(update_fields=['client', 'updated_at'])
        if ticket.assigned_to_id:
            clear_ticket_backlog(ticket)
        _update_sla_state(ticket)
        _log_ticket_event(
            ticket=ticket,
            user=self.request.user,
            event_type='created',
            description='Ticket created.',
            metadata={'public_submission': False},
        )
        assigned_technician = self._auto_assign_ticket(
            ticket,
            originator=self.request.user,
            triage=triage,
            client=client,
        )
        # Ensure serializer.instance reflects post-create auto-assignment fields.
        ticket.refresh_from_db()
        serializer.instance = ticket
        
        # Send notification to customer
        subject = f'Ticket Created - #{ticket.ticket_number or ticket.ticket_id}'
        greeting = f'Hello {ticket.company_name or ticket.contact_person or "there"}'
        details = [
            {'label': 'Ticket ID', 'value': ticket.ticket_number or ticket.ticket_id},
            {'label': 'Status', 'value': ticket.get_status_display()},
            {'label': 'Priority', 'value': ticket.get_priority_display()},
            {'label': 'Assigned To', 'value': assigned_technician.get_full_name() if assigned_technician else 'Pending assignment'},
        ]
        portal_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
        html_message, plain_message = render_client_email(
            title='Support Ticket Created',
            greeting=greeting,
            intro='Your support ticket has been created successfully.',
            details=details,
            cta_label='Open Client Portal',
            cta_url=f'{portal_url}/portal/client',
            note='You can track updates, jobs, and quotations anytime from your client portal.',
        )
        send_mail(
            subject=subject,
            message=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[ticket.email],
            fail_silently=True,
            html_message=html_message or None,
        )

        ticket_ref = ticket.ticket_number or str(ticket.ticket_id)
        creator_name = self.request.user.get_full_name() or self.request.user.username
        staff_recipients = User.objects.filter(
            role__in=['technician', 'manager', 'admin'],
            is_active=True,
        ).exclude(id=self.request.user.id)
        staff_emails = [user.email for user in staff_recipients if user.email]
        if staff_emails:
            send_mail(
                subject=f'New Support Ticket - #{ticket_ref}',
                message=(
                    f'A new support ticket has been submitted.\n\n'
                    f'Created By: {creator_name}\n'
                    f'Company: {ticket.company_name}\n'
                    f'Email: {ticket.email}\n'
                    f'Phone: {ticket.phone or "N/A"}\n'
                    f'Service Type: {ticket.service_type.name if ticket.service_type else "N/A"}\n'
                    f'Priority: {ticket.get_priority_display()}\n'
                    f'Subject: {ticket.subject or "No subject"}\n'
                    f'Message: {ticket.message}\n\n'
                    f'Assignment: {assigned_technician.get_full_name() if assigned_technician else "Unassigned"}\n\n'
                    f'Please review this ticket in the staff portal.'
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=staff_emails,
                fail_silently=True,
            )
        notify_users(
            staff_recipients,
            title=f'New Ticket - {ticket_ref}',
            message=f'{creator_name} created ticket {ticket_ref}: {ticket.subject or "No subject"}',
            link=f'/tickets/{ticket.id}',
            category='ticket',
            channels=getattr(settings, 'STAFF_NOTIFICATION_CHANNELS', None),
        )
        sync_ticket_work_item(ticket)

    def perform_update(self, serializer):
        user = self.request.user
        before = serializer.instance
        if user.role == 'manager':
            raise PermissionDenied('Managers have read-only access to tickets. Use reassignment when needed.')
        old_status = before.status
        old_assigned_to_id = before.assigned_to_id

        if user.role == 'technician':
            if serializer.instance.assigned_to_id != user.id:
                raise PermissionDenied('Technicians can only modify tickets assigned to them.')

            allowed_fields = {'status'}
            incoming_fields = set(serializer.validated_data.keys())
            forbidden_fields = incoming_fields - allowed_fields
            if forbidden_fields:
                raise PermissionDenied('Technicians can only update ticket status.')

            if serializer.validated_data.get('status') == 'unassigned':
                raise PermissionDenied('Technicians are not allowed to unassign tickets.')
        else:
            # Status updates are reserved for the assigned technician only.
            if 'status' in serializer.validated_data:
                raise PermissionDenied('Only the assigned technician can update ticket status.')

            # Ticket creators can edit content fields, but not assignment/priority controls.
            if user.role == 'user':
                if before.user_id != user.id:
                    raise PermissionDenied('You can only edit tickets you created.')
                forbidden_fields = {'priority', 'assigned_to'}
                incoming_fields = set(serializer.validated_data.keys())
                if incoming_fields & forbidden_fields:
                    raise PermissionDenied('You are not allowed to change priority or assignment.')

        ticket = serializer.save()
        _update_sla_state(ticket)

        changed_fields = list(serializer.validated_data.keys())
        if changed_fields:
            _log_ticket_event(
                ticket=ticket,
                user=user,
                event_type='updated',
                description='Ticket updated.',
                metadata={'fields': changed_fields},
            )

        if old_status != ticket.status:
            _log_ticket_event(
                ticket=ticket,
                user=user,
                event_type='status_changed',
                description=f'Status changed from {old_status} to {ticket.status}.',
                metadata={'from': old_status, 'to': ticket.status},
            )
            try:
                process_workflow_rules(ticket, 'ticket_status_changed', actor=user)
            except Exception:
                pass
        if old_assigned_to_id != ticket.assigned_to_id:
            if ticket.assigned_to_id:
                clear_ticket_backlog(ticket)
            _log_ticket_event(
                ticket=ticket,
                user=user,
                event_type='updated',
                description='Ticket assignment changed.',
                metadata={'from_user_id': old_assigned_to_id, 'to_user_id': ticket.assigned_to_id},
            )

        # When an assigned technician completes/closes work, immediately drain one waiting backlog ticket.
        if (
            old_assigned_to_id
            and old_status in ACTIVE_TICKET_STATUSES
            and ticket.status not in ACTIVE_TICKET_STATUSES
        ):
            assign_waiting_ticket_to_technician(
                technician=ticket.assigned_to,
                actor=user,
                trigger='ticket_status_transition',
            )
        sync_ticket_work_item(ticket)
    
    @action(detail=False, methods=['get'])
    def client_history(self, request):
        """
        External client ticket history including technician assistance trail and related jobs.
        """
        user = request.user
        if user.role != 'user':
            raise PermissionDenied('This endpoint is only available to client users.')

        queryset = SupportTicket.objects.filter(
            Q(user=user) | Q(email__iexact=user.email)
        ).distinct().order_by('-created_at')

        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = SupportTicketDetailSerializer(page, many=True, context={'request': request})
            return self.get_paginated_response(serializer.data)

        serializer = SupportTicketDetailSerializer(queryset, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def my_tickets(self, request):
        """Get tickets assigned to current user (technician)"""
        tickets = SupportTicket.objects.filter(assigned_to=request.user)

        status_param = (request.query_params.get('status') or '').strip().lower()
        status_aliases = {
            'resolved': 'solved',
            'completed': 'solved',
        }
        status_param = status_aliases.get(status_param, status_param)
        if status_param and status_param != 'all':
            if status_param == 'unassigned':
                tickets = tickets.filter(assigned_to__isnull=True)
            else:
                tickets = tickets.filter(status=status_param)

        priority = (request.query_params.get('priority') or '').strip().lower()
        if priority:
            tickets = tickets.filter(priority=priority)

        date_from = parse_date(request.query_params.get('created_at__date__gte', ''))
        if date_from:
            tickets = tickets.filter(created_at__date__gte=date_from)

        date_to = parse_date(request.query_params.get('created_at__date__lte', ''))
        if date_to:
            tickets = tickets.filter(created_at__date__lte=date_to)

        search = request.query_params.get('search')
        tickets = self._apply_ticket_search(tickets, search)

        tickets = tickets.order_by('-created_at')
        
        page = self.paginate_queryset(tickets)
        if page is not None:
            serializer = SupportTicketListSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = SupportTicketListSerializer(tickets, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def by_status(self, request):
        """Get tickets filtered by status"""
        status_param = (request.query_params.get('status') or 'pending').strip().lower()
        status_aliases = {
            'resolved': 'solved',
            'completed': 'solved',
        }
        status_param = status_aliases.get(status_param, status_param)

        queryset = self.get_queryset()

        if status_param == 'unassigned':
            tickets = queryset.filter(assigned_to__isnull=True)
        else:
            tickets = queryset.filter(status=status_param)

        assigned_to = request.query_params.get('assigned_to')
        if assigned_to:
            tickets = tickets.filter(assigned_to_id=assigned_to)

        priority = request.query_params.get('priority')
        if priority:
            tickets = tickets.filter(priority=priority)

        date_from = parse_date(request.query_params.get('created_at__date__gte', ''))
        if date_from:
            tickets = tickets.filter(created_at__date__gte=date_from)

        date_to = parse_date(request.query_params.get('created_at__date__lte', ''))
        if date_to:
            tickets = tickets.filter(created_at__date__lte=date_to)

        search = request.query_params.get('search')
        tickets = self._apply_ticket_search(tickets, search)

        tickets = tickets.order_by('-created_at')

        page = self.paginate_queryset(tickets)
        if page is not None:
            serializer = SupportTicketListSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = SupportTicketListSerializer(tickets, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def assign(self, request, pk=None):
        """
        Manual assignment override for managers/admins.
        Useful for urgent re-routing when the originally assigned technician is unavailable.
        """
        if request.user.role not in ['admin', 'manager']:
            raise PermissionDenied('Only managers or admins can manually assign tickets.')

        ticket = self.get_object()
        if request.user.role == 'manager' and ticket.status == 'solved':
            raise PermissionDenied('Managers cannot reassign solved tickets.')
        reassignment_reason = (request.data.get('reason') or '').strip()
        if request.user.role == 'manager' and not reassignment_reason:
            return Response(
                {'error': 'Reassignment reason is required for managers.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        technician_id = request.data.get('technician_id')
        chosen_technician = None

        if technician_id:
            chosen_technician = User.objects.filter(
                id=technician_id,
                role='technician',
                is_active=True,
            ).first()
            if not chosen_technician:
                return Response(
                    {'error': 'Selected technician is invalid or inactive.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            if not technician_is_available_for_ticket(chosen_technician):
                return Response(
                    {'error': 'Selected technician is currently at ticket workload threshold.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        else:
            strategy = getattr(settings, 'AUTO_ASSIGN_TICKET_STRATEGY', 'round_robin')
            chosen_technician = select_available_technician_for_ticket(strategy=strategy)
            if not chosen_technician:
                return Response(
                    {'error': 'No available technician found within workload threshold.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        old_assigned = ticket.assigned_to
        ticket.assigned_to = chosen_technician
        ticket.status = 'open' if ticket.status in ['pending', 'unassigned'] else ticket.status
        ticket.save(update_fields=['assigned_to', 'status', 'updated_at'])
        clear_ticket_backlog(ticket)
        _update_sla_state(ticket)

        _log_ticket_event(
            ticket=ticket,
            user=request.user,
            event_type='updated',
            description=(
                f'Ticket reassigned from '
                f'{old_assigned.get_full_name() if old_assigned else "Unassigned"} to '
                f'{chosen_technician.get_full_name() or chosen_technician.username}.'
            ),
            metadata={
                'from_user_id': old_assigned.id if old_assigned else None,
                'to_user_id': chosen_technician.id,
                'manual_override': True,
                'reason': reassignment_reason,
            },
        )

        ticket_ref = ticket.ticket_number or str(ticket.ticket_id)
        notify_users(
            [chosen_technician],
            title=f'Ticket Assigned - {ticket_ref}',
            message=(
                f'Hello {chosen_technician.get_full_name() or chosen_technician.username},\n\n'
                f'A ticket has been manually assigned to you by {request.user.get_full_name() or request.user.username}.\n\n'
                f'Ticket ID: {ticket_ref}\n'
                f'Company: {ticket.company_name}\n'
                f'Priority: {ticket.get_priority_display()}\n'
                f'Subject: {ticket.subject or "N/A"}\n\n'
                f'Reassignment Reason: {reassignment_reason or "Not provided"}\n\n'
                f'Best regards,\nFSSHELPDESK Team'
            ),
            link=f'/tickets/{ticket.id}',
            category='ticket_assignment',
            channels=getattr(settings, 'ASSIGNMENT_NOTIFICATION_CHANNELS', None),
        )
        sync_ticket_work_item(ticket)

        serializer = SupportTicketDetailSerializer(ticket, context={'request': request})
        return Response(
            {
                'message': f'Ticket assigned to {chosen_technician.get_full_name() or chosen_technician.username}.',
                'ticket': serializer.data,
            },
            status=status.HTTP_200_OK,
        )
    
    @action(detail=True, methods=['post'])
    def reopen(self, request, pk=None):
        """Reopen a solved ticket"""
        ticket = self.get_object()

        if request.user.role != 'technician' or ticket.assigned_to_id != request.user.id:
            raise PermissionDenied('Only the assigned technician can reopen this ticket.')
        
        if ticket.status != 'solved':
            return Response(
                {'error': 'Only solved tickets can be reopened.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        ticket.reopen()
        _update_sla_state(ticket)
        _log_ticket_event(
            ticket=ticket,
            user=request.user,
            event_type='reopened',
            description='Ticket reopened.',
        )

        if ticket.user_id:
            _create_in_app_notifications(
                recipients=User.objects.filter(id=ticket.user_id, is_active=True),
                title=f'Ticket Reopened - {ticket.ticket_number or ticket.ticket_id}',
                message='Your ticket was reopened by the assigned technician.',
                link=f'/tickets/{ticket.id}',
            )
        
        serializer = SupportTicketDetailSerializer(ticket, context={'request': request})
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def mark_solved(self, request, pk=None):
        """Mark ticket as solved"""
        ticket = self.get_object()
        if request.user.role != 'technician' or ticket.assigned_to_id != request.user.id:
            raise PermissionDenied('Only the assigned technician can mark this ticket as solved.')
        ticket.status = 'solved'
        ticket.solved_at = timezone.now()
        ticket.resolved_by = request.user
        ticket.save(update_fields=['status', 'solved_at', 'resolved_by', 'updated_at'])
        clear_ticket_backlog(ticket)
        _update_sla_state(ticket)
        _log_ticket_event(
            ticket=ticket,
            user=request.user,
            event_type='solved',
            description='Ticket marked as solved.',
        )
        assign_waiting_ticket_to_technician(
            technician=ticket.assigned_to,
            actor=request.user,
            trigger='ticket_mark_solved',
        )
        
        # Notify customer
        solved_at = timezone.localtime(ticket.solved_at).strftime('%d %b %Y %H:%M') if ticket.solved_at else 'Just now'
        subject = f'Ticket Solved - #{ticket.ticket_number or ticket.ticket_id}'
        greeting = f'Hello {ticket.company_name or ticket.contact_person or "there"}'
        details = [
            {'label': 'Ticket ID', 'value': ticket.ticket_number or ticket.ticket_id},
            {'label': 'Status', 'value': ticket.get_status_display()},
            {'label': 'Solved At', 'value': solved_at},
        ]
        portal_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
        html_message, plain_message = render_client_email(
            title='Support Ticket Solved',
            greeting=greeting,
            intro='Your support ticket has been marked as solved.',
            details=details,
            cta_label='Review Ticket',
            cta_url=f'{portal_url}/portal/client',
            note='If you need further assistance, you can reopen the ticket from your client portal.',
        )
        send_mail(
            subject=subject,
            message=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[ticket.email],
            fail_silently=True,
            html_message=html_message or None,
        )

        if ticket.user_id:
            _create_in_app_notifications(
                recipients=User.objects.filter(id=ticket.user_id, is_active=True),
                title=f'Ticket Solved - {ticket.ticket_number or ticket.ticket_id}',
                message='Your ticket has been marked as solved.',
                link=f'/tickets/{ticket.id}',
            )
        sync_ticket_work_item(ticket)
        
        serializer = SupportTicketDetailSerializer(ticket, context={'request': request})
        return Response(serializer.data)

    @action(detail=True, methods=['post'])
    def submit_csat(self, request, pk=None):
        """
        Customer satisfaction capture for solved tickets.
        """
        ticket = self.get_object()
        user = request.user

        if user.role != 'user':
            raise PermissionDenied('Only client users can submit CSAT feedback.')
        if ticket.user_id and ticket.user_id != user.id:
            raise PermissionDenied('You can only submit feedback for your own tickets.')
        if ticket.status != 'solved':
            return Response(
                {'error': 'CSAT can only be submitted after a ticket is solved.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        score = request.data.get('score')
        feedback = request.data.get('feedback', '') or ''
        try:
            score = int(score)
        except (TypeError, ValueError):
            return Response({'error': 'Score must be an integer between 1 and 5.'}, status=status.HTTP_400_BAD_REQUEST)
        if score < 1 or score > 5:
            return Response({'error': 'Score must be between 1 and 5.'}, status=status.HTTP_400_BAD_REQUEST)

        ticket.csat_score = score
        ticket.csat_feedback = feedback.strip()
        ticket.csat_submitted_at = timezone.now()
        ticket.save(update_fields=['csat_score', 'csat_feedback', 'csat_submitted_at', 'updated_at'])

        _log_ticket_event(
            ticket=ticket,
            user=request.user,
            event_type='updated',
            description='Customer satisfaction feedback submitted.',
            metadata={'score': score},
        )

        serializer = SupportTicketDetailSerializer(ticket, context={'request': request})
        return Response(serializer.data, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'], url_path='set_tags')
    def set_tags(self, request, pk=None):
        """
        Set (replace) the tags on a ticket.
        Body: {"tag_ids": [1, 2, 3]}
        """
        if request.user.role not in ['admin', 'manager', 'technician']:
            raise PermissionDenied('Insufficient permissions to tag tickets.')
        ticket = self.get_object()
        tag_ids = request.data.get('tag_ids', [])
        tags = Tag.objects.filter(id__in=tag_ids)
        ticket.tags.set(tags)
        from .serializers import TagSerializer as _TagSerializer
        return Response({'tags': _TagSerializer(ticket.tags.all(), many=True).data})

    @action(detail=False, methods=['post'], url_path='bulk_action')
    def bulk_action(self, request):
        """
        Bulk operations on multiple tickets.
        Body: {"action": "status_change"|"assign"|"close", "ticket_ids": [...], "value": "..."}
        """
        if request.user.role not in ['admin', 'manager', 'technician']:
            raise PermissionDenied('Insufficient permissions for bulk actions.')

        action_type = request.data.get('action', '').strip()
        ticket_ids = request.data.get('ticket_ids', [])
        value = request.data.get('value')

        if not ticket_ids or not action_type:
            return Response({'error': 'action and ticket_ids are required.'}, status=status.HTTP_400_BAD_REQUEST)

        qs = self.get_queryset().filter(id__in=ticket_ids)
        count = qs.count()
        if count == 0:
            return Response({'error': 'No matching tickets found.'}, status=status.HTTP_404_NOT_FOUND)
        if request.user.role == 'technician':
            qs = qs.filter(assigned_to_id=request.user.id)
            if qs.count() != count:
                raise PermissionDenied('Technicians can only update tickets assigned to them.')

        if action_type == 'status_change':
            allowed = ['pending', 'open', 'solved', 'reopened', 'closed', 'unassigned']
            if value not in allowed:
                return Response({'error': f'Invalid status: {value}'}, status=status.HTTP_400_BAD_REQUEST)
            qs.update(status=value, updated_at=timezone.now())

        elif action_type == 'assign':
            if value:
                tech = User.objects.filter(id=value, role__in=['technician', 'admin', 'manager'], is_active=True).first()
                if not tech:
                    return Response({'error': 'Technician not found.'}, status=status.HTTP_400_BAD_REQUEST)
                qs.update(assigned_to=tech, status='open', updated_at=timezone.now())
            else:
                qs.update(assigned_to=None, updated_at=timezone.now())

        elif action_type == 'close':
            qs.update(status='solved', solved_at=timezone.now(), updated_at=timezone.now())

        elif action_type == 'delete':
            if request.user.role != 'admin':
                raise PermissionDenied('Only admins can bulk delete tickets.')
            qs.delete()
            return Response({'message': f'{count} ticket(s) deleted.'}, status=status.HTTP_200_OK)

        else:
            return Response({'error': f'Unknown action: {action_type}'}, status=status.HTTP_400_BAD_REQUEST)

        return Response({'message': f'{count} ticket(s) updated.', 'count': count}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def merge(self, request, pk=None):
        """
        Merge current ticket into a target ticket.
        Body: {"target_ticket_id": <id>}
        """
        source = self.get_object()
        if request.user.role not in ['admin', 'manager']:
            raise PermissionDenied('Only admin or manager can merge tickets.')

        target_id = request.data.get('target_ticket_id')
        if not target_id:
            return Response(
                {'error': 'target_ticket_id is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            target = SupportTicket.objects.get(id=target_id)
        except SupportTicket.DoesNotExist:
            return Response(
                {'error': 'Target ticket not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        if source.id == target.id:
            return Response(
                {'error': 'A ticket cannot be merged into itself.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if source.merged_into_id:
            return Response(
                {'error': 'This ticket has already been merged.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        source.comments.update(ticket=target)
        source.attachments.update(ticket=target)

        source.merged_into = target
        source.status = 'solved'
        source.solved_at = timezone.now()
        source.save(update_fields=['merged_into', 'status', 'solved_at', 'updated_at'])

        _log_ticket_event(
            ticket=source,
            user=request.user,
            event_type='merged',
            description=f'Merged into ticket #{target.ticket_number or target.ticket_id}.',
            metadata={'target_ticket_id': target.id},
        )
        _log_ticket_event(
            ticket=target,
            user=request.user,
            event_type='merged',
            description=f'Absorbed merged ticket #{source.ticket_number or source.ticket_id}.',
            metadata={'source_ticket_id': source.id},
        )

        serializer = SupportTicketDetailSerializer(target, context={'request': request})
        return Response(
            {'message': 'Tickets merged successfully.', 'target_ticket': serializer.data},
            status=status.HTTP_200_OK
        )


class TicketCommentViewSet(viewsets.ModelViewSet):
    """
    CRUD operations for ticket comments
    """
    serializer_class = TicketCommentSerializer
    permission_classes = (IsAuthenticated,)

    def _get_accessible_tickets(self):
        user = self.request.user
        if user.role in ['admin', 'manager']:
            return SupportTicket.objects.all()
        if user.role == 'technician':
            return SupportTicket.objects.all()
        return SupportTicket.objects.filter(user=user)
    
    def get_queryset(self):
        ticket_id = self.kwargs.get('ticket_pk')
        queryset = TicketComment.objects.filter(
            ticket_id=ticket_id,
            ticket__in=self._get_accessible_tickets()
        )
        if self.request.user.role == 'user':
            queryset = queryset.filter(is_internal=False)
        return queryset
    
    def perform_create(self, serializer):
        ticket_id = self.kwargs.get('ticket_pk')
        ticket = self._get_accessible_tickets().filter(id=ticket_id).first()
        if not ticket:
            raise PermissionDenied('You are not allowed to comment on this ticket.')
        if self.request.user.role == 'manager':
            raise PermissionDenied('Managers have read-only access on tickets.')

        # Allow client portal users to comment on their own tickets at any stage.
        # Keep the legacy restriction for non-client roles only.
        if (
            self.request.user.role != 'user'
            and ticket.user_id == self.request.user.id
            and ticket.status != 'solved'
        ):
            raise PermissionDenied('Ticket creators can only comment after the ticket is solved.')

        if self.request.user.role == 'technician' and ticket.assigned_to_id != self.request.user.id:
            raise PermissionDenied('Technicians can only comment on tickets assigned to them.')
        
        is_internal = serializer.validated_data.get('is_internal', True)
        if self.request.user.role == 'user':
            is_internal = False

        comment = serializer.save(
            ticket=ticket,
            author=self.request.user,
            is_internal=is_internal
        )
        _log_ticket_event(
            ticket=ticket,
            user=self.request.user,
            event_type='comment_added',
            description='Comment added.',
            metadata={'is_internal': comment.is_internal},
        )
        
        # Notify customer if comment is not internal
        if not comment.is_internal:
            preview = (comment.content or '').strip()
            if len(preview) > 200:
                preview = preview[:197] + '...'
            author_name = comment.author.get_full_name() or comment.author.username if comment.author else 'Support'
            subject = f'New Comment on Ticket #{ticket.ticket_number or ticket.ticket_id}'
            greeting = f'Hello {ticket.company_name or ticket.contact_person or "there"}'
            details = [
                {'label': 'Ticket ID', 'value': ticket.ticket_number or ticket.ticket_id},
                {'label': 'From', 'value': author_name},
                {'label': 'Message', 'value': preview or 'New update posted'},
            ]
            portal_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
            cta_url = f'{portal_url}/portal/client' if ticket.user_id else f'{portal_url}/portal#check'
            html_message, plain_message = render_client_email(
                title='New Ticket Update',
                greeting=greeting,
                intro='A new comment has been added to your ticket.',
                details=details,
                cta_label='View Ticket',
                cta_url=cta_url,
                note='Reply from your portal to keep the conversation moving.',
            )
            send_mail(
                subject=subject,
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[ticket.email],
                fail_silently=True,
                html_message=html_message or None,
            )

            # In-app bell notification to ticket owner when staff posts public reply.
            if self.request.user.role in ['technician', 'admin', 'manager', 'accounts'] and ticket.user_id:
                _create_in_app_notifications(
                    recipients=User.objects.filter(id=ticket.user_id, is_active=True),
                    title=f'New Support Reply - {ticket.ticket_number or ticket.ticket_id}',
                    message=(
                        f'{self.request.user.get_full_name() or self.request.user.username} '
                        f'replied on your ticket.'
                    ),
                    link=f'/tickets/{ticket.id}',
                )

        # In-app notification for the assigned technician when a client posts a follow-up.
        if self.request.user.role == 'user':
            recipients = []
            if ticket.assigned_to and ticket.assigned_to.is_active:
                recipients = [ticket.assigned_to]

            ticket_ref = ticket.ticket_number or str(ticket.ticket_id)
            message_preview = (comment.content or '').strip()
            if len(message_preview) > 140:
                message_preview = f'{message_preview[:137]}...'

            if recipients:
                _create_in_app_notifications(
                    recipients=recipients,
                    title=f'Client Follow-up - {ticket_ref}',
                    message=(
                        f'Client {self.request.user.get_full_name() or self.request.user.username} '
                        f'sent a message on ticket {ticket_ref}: "{message_preview}"'
                    ),
                    category='ticket_feedback',
                    link=f'/tickets/{ticket.id}',
                )


class TagViewSet(viewsets.ModelViewSet):
    """CRUD for ticket tags. Create/edit/delete restricted to managers/admins."""
    serializer_class = TagSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [SearchFilter]
    search_fields = ['name', 'description']

    def get_queryset(self):
        return Tag.objects.all()

    def perform_create(self, serializer):
        if self.request.user.role not in ['admin', 'manager']:
            raise PermissionDenied('Only managers and admins can create tags.')
        serializer.save()

    def perform_update(self, serializer):
        if self.request.user.role not in ['admin', 'manager']:
            raise PermissionDenied('Only managers and admins can edit tags.')
        serializer.save()

    def perform_destroy(self, instance):
        if self.request.user.role not in ['admin', 'manager']:
            raise PermissionDenied('Only managers and admins can delete tags.')
        instance.delete()


class TicketAttachmentViewSet(viewsets.ModelViewSet):
    """
    Upload and manage ticket attachments
    """
    serializer_class = TicketAttachmentSerializer
    permission_classes = (IsAuthenticated,)

    def _get_accessible_tickets(self):
        user = self.request.user
        if user.role in ['admin', 'manager']:
            return SupportTicket.objects.all()
        if user.role == 'technician':
            return SupportTicket.objects.all()
        return SupportTicket.objects.filter(user=user)
    
    def get_queryset(self):
        ticket_id = self.kwargs.get('ticket_pk')
        return TicketAttachment.objects.filter(
            ticket_id=ticket_id,
            ticket__in=self._get_accessible_tickets()
        )
    
    def perform_create(self, serializer):
        ticket_id = self.kwargs.get('ticket_pk')
        ticket = self._get_accessible_tickets().filter(id=ticket_id).first()
        if not ticket:
            raise PermissionDenied('You are not allowed to upload files to this ticket.')
        if self.request.user.role == 'manager':
            raise PermissionDenied('Managers have read-only access on tickets.')

        if self.request.user.role == 'technician' and ticket.assigned_to_id != self.request.user.id:
            raise PermissionDenied('Technicians can only upload files to tickets assigned to them.')
        
        file = self.request.FILES['file']
        
        attachment = serializer.save(
            ticket=ticket,
            filename=file.name,
            file_size=file.size,
            file_type=file.name.split('.')[-1].lower()
        )
        _log_ticket_event(
            ticket=ticket,
            user=self.request.user,
            event_type='attachment_added',
            description=f'Attachment uploaded: {attachment.filename}',
            metadata={'attachment_id': attachment.id, 'file_type': attachment.file_type},
        )
