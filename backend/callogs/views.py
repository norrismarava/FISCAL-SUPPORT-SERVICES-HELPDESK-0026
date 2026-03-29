from rest_framework import viewsets, generics, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.filters import SearchFilter, OrderingFilter
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_date
from django.core.mail import send_mail
from django.conf import settings
from django.http import HttpResponse
import logging
import csv

from users.models import User, Notification
from dashboard.models import RoutingRule
from users.workitems import get_or_create_client_for_email, sync_job_work_item
try:
    from backend.email_utils import render_client_email
except ModuleNotFoundError:
    from email_utils import render_client_email
from notifications.utils import notify_users
from helpdesk_backend.assignment import (
    select_available_technician_for_job,
    get_overloaded_technicians,
    send_overload_notification,
    technician_is_available_for_job,
)
from tickets.backlog import assign_waiting_ticket_to_technician
from .backlog import enqueue_job, clear_job_backlog, assign_waiting_job_to_technician

from .models import CallLog, EngineerComment, CallLogActivity
from .serializers import (
    CallLogListSerializer, CallLogDetailSerializer,
    CallLogCreateSerializer, CallLogUpdateSerializer,
    EngineerCommentSerializer, CallLogActivitySerializer
)
from .permissions import IsStaffUser, IsAccountsOrAdmin

logger = logging.getLogger(__name__)


class CallLogViewSet(viewsets.ModelViewSet):
    """
    CRUD operations for call logs/job cards
    """
    permission_classes = (IsAuthenticated, IsStaffUser)
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_fields = {
        'status': ['exact'],
        'job_type': ['exact'],
        'fault_type': ['exact'],
        'assigned_technician': ['exact'],
        'created_at': ['date__gte', 'date__lte'],
    }
    search_fields = ['job_number', 'customer_name', 'customer_email', 'fault_description']
    ordering_fields = ['created_at', 'booking_date', 'status']
    ordering = ['-created_at']
    active_job_statuses = ('pending', 'assigned', 'in_progress')

    def _normalize_text(self, value):
        return (value or '').strip().lower()

    def _split_csv(self, value):
        if isinstance(value, str):
            return [item.strip() for item in value.split(',') if item.strip()]
        if isinstance(value, (list, tuple, set)):
            return [str(item).strip() for item in value if str(item).strip()]
        return []

    def _match_contains(self, haystack, needle):
        needle = self._normalize_text(needle)
        return bool(needle and needle in self._normalize_text(haystack))

    def _coerce_id_list(self, values):
        cleaned = []
        for raw in values or []:
            try:
                cleaned.append(int(raw))
            except (TypeError, ValueError):
                continue
        return cleaned

    def _job_required_skills(self, call_log):
        fault_key = self._normalize_text(getattr(call_log, 'fault_type', ''))
        skills = []
        if 'license' in fault_key or 'tax' in fault_key:
            skills += ['sage_pastel', 'accounting_software', 'tax']
        if 'install' in fault_key:
            skills += ['hardware', 'software']
        if 'support' in fault_key:
            skills += ['general_support']
        if 'smartmini' in fault_key:
            skills += ['smartmini']
        if 'makute' in fault_key:
            skills += ['makute']
        return list(dict.fromkeys([s for s in skills if s]))

    def _routing_rule_matches_job(self, rule, call_log):
        match_value = self._normalize_text(rule.match_value)
        if not match_value:
            return False

        if rule.rule_type == 'customer':
            blob = ' '.join([call_log.customer_name or '', call_log.customer_email or '', call_log.customer_phone or ''])
            return self._match_contains(blob, match_value)
        if rule.rule_type == 'fault_type':
            return self._match_contains(getattr(call_log, 'fault_type', ''), match_value)
        if rule.rule_type == 'service_type':
            related_service = getattr(getattr(call_log, 'related_ticket', None), 'service_type', None)
            service_name = self._normalize_text(getattr(related_service, 'name', ''))
            return self._match_contains(service_name, match_value)
        if rule.rule_type == 'keyword':
            job_text = ' '.join([call_log.fault_description or '', call_log.special_terms_notes or ''])
            return self._match_contains(job_text, match_value)
        return False

    def _resolve_routing_rule_for_job(self, call_log):
        rules = (
            RoutingRule.objects
            .filter(is_active=True)
            .filter(Q(applies_to='both') | Q(applies_to='job'))
            .order_by('priority', 'id')
        )
        for rule in rules:
            if self._routing_rule_matches_job(rule, call_log):
                preferred_ids = self._coerce_id_list(rule.preferred_technician_ids)
                preferred_only = rule.strategy == 'preferred_only'
                return rule, preferred_ids, preferred_only
        return None, [], False

    def _extract_preferred_job_usernames(self, call_log, originator=None):
        """
        Supports:
        - legacy flat map: {"support": ["tech1", "tech2"]}
        - rule map:
          {
            "requestor": {"brighton.zhou@company.com": ["tech1"]},
            "fault_type": {"support": ["tech2"]},
            "customer": {"acme": ["tech3"]},
            "keyword": {"zimra": ["tech4"]}
          }
        """
        rules = getattr(settings, 'AUTO_ASSIGN_JOB_RULES', {}) or {}
        usernames = []

        fault_key = self._normalize_text(getattr(call_log, 'fault_type', ''))
        if isinstance(rules, dict) and fault_key:
            legacy_hits = rules.get(fault_key)
            if isinstance(legacy_hits, list):
                usernames.extend(self._split_csv(legacy_hits))

        if not isinstance(rules, dict):
            return list(dict.fromkeys(usernames))

        requestor_rules = rules.get('requestor', {}) or {}
        fault_rules = rules.get('fault_type', {}) or {}
        customer_rules = rules.get('customer', {}) or {}
        keyword_rules = rules.get('keyword', {}) or {}

        requestor_blob = ' '.join([
            getattr(originator, 'username', '') or '',
            getattr(originator, 'email', '') or '',
            getattr(originator, 'first_name', '') or '',
            getattr(originator, 'last_name', '') or '',
            getattr(originator, 'get_full_name', lambda: '')() or '',
        ])
        customer_blob = ' '.join([
            call_log.customer_name or '',
            call_log.customer_email or '',
            call_log.customer_phone or '',
        ])
        job_text = ' '.join([call_log.fault_description or '', call_log.special_terms_notes or ''])

        if isinstance(requestor_rules, dict):
            for requestor_key, mapped in requestor_rules.items():
                if self._match_contains(requestor_blob, requestor_key):
                    usernames.extend(self._split_csv(mapped))

        if isinstance(fault_rules, dict):
            for fault_rule_key, mapped in fault_rules.items():
                if self._match_contains(fault_key, fault_rule_key):
                    usernames.extend(self._split_csv(mapped))

        if isinstance(customer_rules, dict):
            for customer_key, mapped in customer_rules.items():
                if self._match_contains(customer_blob, customer_key):
                    usernames.extend(self._split_csv(mapped))

        if isinstance(keyword_rules, dict):
            for keyword, mapped in keyword_rules.items():
                if self._match_contains(job_text, keyword):
                    usernames.extend(self._split_csv(mapped))

        return list(dict.fromkeys(usernames))

    def _create_in_app_notifications(self, recipients, title, message, link='', category='system'):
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

    def get_permissions(self):
        # Allow client users to access only customer_jobs endpoint.
        if self.action == 'customer_jobs':
            return [IsAuthenticated()]
        return [permission() for permission in self.permission_classes]

    def _get_accounts_notification_recipients(self):
        recipients = set()

        # All active accounts users.
        recipients.update(
            User.objects.filter(role='accounts', is_active=True).exclude(email='').values_list('email', flat=True)
        )

        # Named/static recipients from settings for leadership.
        for key in ['REPORT_MR_DANIEL_EMAIL', 'REPORT_MR_TAPIWA_EMAIL']:
            value = getattr(settings, key, '')
            if value:
                recipients.add(value)

        extra = getattr(settings, 'ACCOUNTS_NOTIFICATION_RECIPIENTS', []) or []
        recipients.update([email for email in extra if email])
        return sorted(recipients)

    def _get_job_event_notification_recipients(self):
        """
        Accounts + admin + static distribution list for finance hand-off events.
        """
        recipients = set(self._get_accounts_notification_recipients())
        recipients.update(
            User.objects.filter(role='admin', is_active=True).exclude(email='').values_list('email', flat=True)
        )
        return sorted(recipients)

    def _should_notify_for_status(self, status_value):
        configured = getattr(settings, 'JOB_STATUS_NOTIFY_EVENTS', ['complete']) or ['complete']
        configured = [str(item).strip().lower() for item in configured if str(item).strip()]
        return str(status_value or '').lower() in configured

    def _build_accounts_handoff_message(self, call_log, old_status, new_status, changed_by, request=None):
        job_url = None
        if request:
            job_url = request.build_absolute_uri(f'/api/call-logs/{call_log.id}/')

        return (
            f'Hello Team,\n\n'
            f'Job status changed and requires finance visibility.\n\n'
            f'Job Number: {call_log.job_number}\n'
            f'Customer: {call_log.customer_name}\n'
            f'Customer Email: {call_log.customer_email}\n'
            f'Customer Phone: {call_log.customer_phone}\n'
            f'Fault Type/Service: {call_log.get_fault_type_display()}\n'
            f'Fault Description: {call_log.fault_description or "N/A"}\n'
            f'Status Change: {old_status} -> {new_status}\n'
            f'Changed By: {changed_by.get_full_name() if changed_by else "System"}\n'
            f'Assigned Technician: {call_log.assigned_technician.get_full_name() if call_log.assigned_technician else "Unassigned"}\n\n'
            f'Financial Details:\n'
            f'Full Amount: {call_log.currency} {call_log.full_amount}\n'
            f'Amount Deposited: {call_log.currency} {call_log.amount_deposited}\n'
            f'Balance Due: {call_log.currency} {call_log.balance_due}\n'
            f'Amount Charged: {call_log.currency} {call_log.amount_charged}\n'
            f'Payment Terms Type: {call_log.get_payment_terms_type_display() if call_log.payment_terms_type else "N/A"}\n'
            f'Discount Amount: {call_log.currency} {call_log.discount_amount}\n'
            f'Special Terms Notes: {call_log.special_terms_notes or "N/A"}\n'
            f'Invoice Number: {call_log.invoice_number or "N/A"}\n'
            f'ZIMRA Reference: {call_log.zimra_reference or "N/A"}\n\n'
            f'Operational Dates:\n'
            f'Date Booked: {call_log.booking_date or "N/A"}\n'
            f'Date Resolved: {call_log.resolution_date or "N/A"}\n'
            f'Time Start: {call_log.time_start or "N/A"}\n'
            f'Time Finish: {call_log.time_finish or "N/A"}\n'
            f'Billed Hours: {call_log.billed_hours or "N/A"}\n'
            f'Completed At: {call_log.completed_at or "N/A"}\n'
            f'Created At: {call_log.created_at}\n'
            f'Updated At: {call_log.updated_at}\n\n'
            f'Internal API Link: {job_url or "N/A"}\n\n'
            f'Please review and update billing/ledger records accordingly.\n\n'
            f'Best regards,\nFSSHELPDESK'
        )

    def _notify_job_status_event(self, call_log, old_status, new_status, changed_by, request=None):
        if not self._should_notify_for_status(new_status):
            return

        recipients = self._get_job_event_notification_recipients()
        if not recipients:
            return

        send_mail(
            subject=f'Job Status Event - {call_log.job_number} ({old_status} -> {new_status})',
            message=self._build_accounts_handoff_message(
                call_log=call_log,
                old_status=old_status,
                new_status=new_status,
                changed_by=changed_by,
                request=request,
            ),
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=recipients,
            fail_silently=True,
        )

    def _auto_assign_job(self, call_log, originator=None):
        preferred_usernames = self._extract_preferred_job_usernames(call_log, originator=originator)
        preferred_ids = list(
            User.objects.filter(username__in=preferred_usernames, role='technician', is_active=True).values_list('id', flat=True)
        )

        rule, rule_ids, preferred_only = self._resolve_routing_rule_for_job(call_log)
        preferred_ids = list(dict.fromkeys([*preferred_ids, *rule_ids]))
        required_skills = self._job_required_skills(call_log)

        technician = select_available_technician_for_job(
            preferred_user_ids=preferred_ids,
            required_skills=required_skills,
            preferred_only=preferred_only,
        )
        if technician:
            call_log.assigned_technician = technician
            call_log.status = 'assigned'
            call_log.save(update_fields=['assigned_technician', 'status', 'updated_at'])
            clear_job_backlog(call_log)
            CallLogActivity.objects.create(
                call_log=call_log,
                user=originator,
                activity_type='assigned',
                description=f'Auto-assigned to {technician.get_full_name()} based on routing rules.'
            )
            notify_users(
                [technician],
                title=f'Job Assigned - {call_log.job_number}',
                message=(
                    f'Hello {technician.get_full_name() or technician.username},\n\n'
                    f'A job has been auto-assigned to you.\n\n'
                    f'Job Number: {call_log.job_number}\n'
                    f'Customer: {call_log.customer_name}\n'
                    f'Fault Type: {call_log.get_fault_type_display()}\n\n'
                    f'Best regards,\nFSSHELPDESK Team'
                ),
                link=f'/call-logs/{call_log.id}',
                category='job_assignment',
                channels=getattr(settings, 'ASSIGNMENT_NOTIFICATION_CHANNELS', None),
            )
            return technician

        enqueue_job(call_log, reason='threshold_full' if not preferred_only else 'routing_rule_no_match')
        send_overload_notification(
            get_overloaded_technicians(),
            context='Job auto-assignment'
        )
        return None
    
    def get_queryset(self):
        user = self.request.user
        
        # Admins and managers see all jobs
        if user.role in ['admin', 'manager', 'accounts']:
            return CallLog.objects.all()
        
        # Technicians can view all jobs (read-only for non-assigned enforced on mutation endpoints).
        elif user.role == 'technician':
            return CallLog.objects.all()
        
        return CallLog.objects.none()
    
    def get_serializer_class(self):
        if self.action == 'list':
            return CallLogListSerializer
        elif self.action == 'create':
            return CallLogCreateSerializer
        elif self.action in ['update', 'partial_update']:
            return CallLogUpdateSerializer
        return CallLogDetailSerializer
    
    def perform_create(self, serializer):
        user = self.request.user
        if user.role != 'accounts':
            raise PermissionDenied('Only Accounts users are allowed to create job cards.')

        old_status = None
        call_log = serializer.save()
        completion_transition = old_status != call_log.status and call_log.status == 'complete'
        if completion_transition:
            if not call_log.completed_at:
                call_log.completed_at = timezone.now()
                call_log.save(update_fields=['completed_at', 'updated_at'])

            if call_log.resolution_notes:
                EngineerComment.objects.create(
                    call_log=call_log,
                    engineer=user,
                    comment=call_log.resolution_notes
                )

            subject = f'Job Completed - {call_log.job_number}'
            greeting = f'Hello {call_log.customer_name or "there"}'
            details = [
                {'label': 'Job Number', 'value': call_log.job_number},
                {'label': 'Fault Type', 'value': call_log.get_fault_type_display()},
                {'label': 'Resolution Notes', 'value': call_log.resolution_notes or 'Completed'},
            ]
            portal_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
            html_message, plain_message = render_client_email(
                title='Job Completed',
                greeting=greeting,
                intro='Your job has been completed successfully.',
                details=details,
                cta_label='View Job',
                cta_url=f'{portal_url}/portal/client',
                note='Thank you for your business. Let us know if you need anything else.',
            )
            send_mail(
                subject=subject,
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[call_log.customer_email],
                fail_silently=True,
                html_message=html_message or None,
            )

            customer_portal_users = User.objects.filter(
                role='user',
                email__iexact=call_log.customer_email,
                is_active=True,
            )
            self._create_in_app_notifications(
                recipients=customer_portal_users,
                title=f'Job Completed - {call_log.job_number}',
                message='Your job card has been marked as completed.',
                link='/portal',
            )
        client = call_log.client
        if not client:
            client = get_or_create_client_for_email(
                email=call_log.customer_email,
                full_name=call_log.customer_name,
                phone=call_log.customer_phone,
                address=call_log.customer_address,
                company_name=call_log.customer_name,
            )
            if client and call_log.client_id != client.id:
                call_log.client = client
                call_log.save(update_fields=['client', 'updated_at'])

        assigned_technician = self._auto_assign_job(call_log, originator=self.request.user)
        sync_job_work_item(call_log)

        # Notify client (email + in-app) about job creation
        recipient_email = (call_log.customer_email or '').strip()
        if not recipient_email and call_log.client:
            fallback_email = (call_log.client.email or '').strip()
            if not fallback_email and getattr(call_log.client, 'user_id', None):
                fallback_email = (call_log.client.user.email or '').strip()
            if fallback_email:
                recipient_email = fallback_email
                call_log.customer_email = fallback_email
                call_log.save(update_fields=['customer_email', 'updated_at'])

        if recipient_email:
            portal_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
            assigned_label = (
                assigned_technician.get_full_name()
                if assigned_technician else 'Pending assignment'
            )
            details = [
                {'label': 'Job Number', 'value': call_log.job_number},
                {'label': 'Status', 'value': call_log.get_status_display() if hasattr(call_log, 'get_status_display') else call_log.status},
                {'label': 'Fault Type', 'value': call_log.get_fault_type_display()},
                {'label': 'Assigned To', 'value': assigned_label},
            ]
            if call_log.booking_date:
                details.append({'label': 'Date Booked', 'value': str(call_log.booking_date)})
            if call_log.booking_time:
                details.append({'label': 'Time Booked', 'value': str(call_log.booking_time)})

            html_message, plain_message = render_client_email(
                title='Job Created',
                greeting=f'Hello {call_log.customer_name or "there"}',
                intro='Your job has been logged successfully. You can follow updates in your client portal.',
                details=details,
                cta_label='View Job',
                cta_url=f'{portal_url}/portal/client',
                note='Thank you for choosing Fiscal Support Services.',
            )
            try:
                send_mail(
                    subject=f'Job Created - {call_log.job_number}',
                    message=plain_message,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[recipient_email],
                    fail_silently=True,
                    html_message=html_message or None,
                )
            except Exception:
                logger.exception('Failed to send job created email for %s', call_log.job_number)

            customer_portal_users = User.objects.filter(
                role='user',
                email__iexact=recipient_email,
                is_active=True,
            )
            self._create_in_app_notifications(
                recipients=customer_portal_users,
                title=f'Job Created - {call_log.job_number}',
                message='Your job has been logged successfully.',
                link='/portal',
            )
        
        # Notify managers
        managers = User.objects.filter(role='manager', is_active=True)
        manager_emails = [m.email for m in managers]
        
        if manager_emails:
            send_mail(
                subject=f'New Job Card Created - {call_log.job_number}',
                message=f'A new job card has been created.\n\n'
                        f'Job Number: {call_log.job_number}\n'
                        f'Customer: {call_log.customer_name}\n'
                        f'Fault Type: {call_log.get_fault_type_display()}\n'
                        f'Amount: {call_log.currency} {call_log.amount_charged}\n\n'
                        f'Assignment: {assigned_technician.get_full_name() if assigned_technician else "Pending manual assignment"}\n\n'
                        f'Please review and assign.',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=manager_emails,
                fail_silently=True,
            )

        staff_recipients = User.objects.filter(
            role__in=['technician', 'manager', 'admin'],
            is_active=True,
        ).exclude(id=self.request.user.id)
        notify_users(
            staff_recipients,
            title=f'New Job Card - {call_log.job_number}',
            message=(
                f'{self.request.user.get_full_name() or self.request.user.username} created job '
                f'{call_log.job_number} for {call_log.customer_name}.'
            ),
            link=f'/call-logs/{call_log.id}',
            category='job',
            channels=getattr(settings, 'STAFF_NOTIFICATION_CHANNELS', None),
        )

    def perform_update(self, serializer):
        user = self.request.user
        if user.role == 'manager':
            raise PermissionDenied('Managers have read-only access to job cards. Use reassignment when needed.')
        old_status = serializer.instance.status
        assigned_technician = serializer.instance.assigned_technician
        if user.role == 'technician':
            if serializer.instance.assigned_technician_id != user.id:
                raise PermissionDenied('Technicians can only modify job cards assigned to them.')

            allowed_fields = {'status', 'resolution_notes', 'resolution_date', 'resolution_time'}
            incoming_fields = set(serializer.validated_data.keys())
            forbidden_fields = incoming_fields - allowed_fields
            if forbidden_fields:
                raise PermissionDenied('Technicians can only update job status and resolution time/details.')

            if serializer.validated_data.get('status') == 'unassigned':
                raise PermissionDenied('Technicians are not allowed to unassign job cards.')

        call_log = serializer.save()
        if not call_log.client and call_log.customer_email:
            client = get_or_create_client_for_email(
                email=call_log.customer_email,
                full_name=call_log.customer_name,
                phone=call_log.customer_phone,
                address=call_log.customer_address,
                company_name=call_log.customer_name,
            )
            if client and call_log.client_id != client.id:
                call_log.client = client
                call_log.save(update_fields=['client', 'updated_at'])

        sync_job_work_item(call_log)
        if (
            assigned_technician
            and old_status in self.active_job_statuses
            and call_log.status not in self.active_job_statuses
        ):
            assign_waiting_job_to_technician(
                technician=assigned_technician,
                actor=user,
                trigger='job_status_transition',
            )
            assign_waiting_ticket_to_technician(
                technician=assigned_technician,
                actor=user,
                trigger='job_status_transition',
            )
    
    @action(detail=False, methods=['get'])
    def my_jobs(self, request):
        """Get jobs assigned to current user"""
        if request.user.role in ['admin', 'manager', 'accounts']:
            jobs = CallLog.objects.all()
        else:
            jobs = CallLog.objects.filter(assigned_technician=request.user)

        status_param = (request.query_params.get('status') or '').strip()
        if status_param and status_param != 'all':
            if status_param == 'unassigned':
                jobs = jobs.filter(assigned_technician__isnull=True)
            else:
                jobs = jobs.filter(status=status_param)

        job_type = (request.query_params.get('job_type') or '').strip().lower()
        if job_type:
            jobs = jobs.filter(job_type=job_type)

        date_from = parse_date(request.query_params.get('created_at__date__gte', ''))
        if date_from:
            jobs = jobs.filter(created_at__date__gte=date_from)

        date_to = parse_date(request.query_params.get('created_at__date__lte', ''))
        if date_to:
            jobs = jobs.filter(created_at__date__lte=date_to)

        search = (request.query_params.get('search') or '').strip()
        if search:
            jobs = jobs.filter(
                Q(job_number__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(customer_email__icontains=search)
                | Q(fault_description__icontains=search)
            )

        jobs = jobs.order_by('-created_at')
        
        page = self.paginate_queryset(jobs)
        if page is not None:
            serializer = CallLogListSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = CallLogListSerializer(jobs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def customer_jobs(self, request):
        """Customer portal endpoint: jobs matching the authenticated client's email."""
        if request.user.role != 'user':
            raise PermissionDenied('This endpoint is only available to client users.')

        email = (request.user.email or '').strip()
        if not email:
            return Response([], status=status.HTTP_200_OK)

        jobs = CallLog.objects.filter(customer_email__iexact=email).order_by('-created_at')
        page = self.paginate_queryset(jobs)
        if page is not None:
            serializer = CallLogListSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = CallLogListSerializer(jobs, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'])
    def by_status(self, request):
        """Get jobs filtered by status"""
        status_param = (request.query_params.get('status') or 'pending').strip().lower()
        status_aliases = {
            'completed': 'complete',
        }
        status_param = status_aliases.get(status_param, status_param)

        queryset = self.get_queryset()

        if status_param == 'all':
            jobs = queryset
        elif status_param == 'unassigned':
            jobs = queryset.filter(assigned_technician__isnull=True)
        else:
            jobs = queryset.filter(status=status_param)

        job_type = (request.query_params.get('job_type') or '').strip().lower()
        if job_type:
            jobs = jobs.filter(job_type=job_type)

        technician_id = request.query_params.get('assigned_technician')
        if technician_id:
            jobs = jobs.filter(assigned_technician_id=technician_id)

        date_from = parse_date(request.query_params.get('created_at__date__gte', ''))
        if date_from:
            jobs = jobs.filter(created_at__date__gte=date_from)

        date_to = parse_date(request.query_params.get('created_at__date__lte', ''))
        if date_to:
            jobs = jobs.filter(created_at__date__lte=date_to)

        search = (request.query_params.get('search') or '').strip()
        if search:
            jobs = jobs.filter(
                Q(job_number__icontains=search)
                | Q(customer_name__icontains=search)
                | Q(customer_email__icontains=search)
                | Q(fault_description__icontains=search)
            )

        jobs = jobs.order_by('-created_at')

        page = self.paginate_queryset(jobs)
        if page is not None:
            serializer = CallLogListSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        
        serializer = CallLogListSerializer(jobs, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def assign(self, request, pk=None):
        """
        Manual reassignment override for managers/admins with reason capture.
        """
        if request.user.role not in ['admin', 'manager']:
            raise PermissionDenied('Only managers or admins can manually reassign jobs.')

        call_log = self.get_object()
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
            if not technician_is_available_for_job(chosen_technician):
                return Response(
                    {'error': 'Selected technician is currently at workload threshold.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
        else:
            chosen_technician = select_available_technician_for_job()
            if not chosen_technician:
                return Response(
                    {'error': 'No available technician found within workload threshold.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

        old_assigned = call_log.assigned_technician
        call_log.assigned_technician = chosen_technician
        call_log.status = 'assigned' if call_log.status in ['pending'] else call_log.status
        call_log.save(update_fields=['assigned_technician', 'status', 'updated_at'])
        clear_job_backlog(call_log)

        CallLogActivity.objects.create(
            call_log=call_log,
            user=request.user,
            activity_type='assigned',
            description=(
                f'Reassigned from '
                f'{old_assigned.get_full_name() if old_assigned else "Unassigned"} '
                f'to {chosen_technician.get_full_name() or chosen_technician.username}. '
                f'Reason: {reassignment_reason or "Not provided"}.'
            ),
        )

        notify_users(
            [chosen_technician],
            title=f'Job Reassigned - {call_log.job_number}',
            message=(
                f'Hello {chosen_technician.get_full_name() or chosen_technician.username},\n\n'
                f'A job has been manually reassigned to you by '
                f'{request.user.get_full_name() or request.user.username}.\n\n'
                f'Job Number: {call_log.job_number}\n'
                f'Customer: {call_log.customer_name}\n'
                f'Fault Type: {call_log.get_fault_type_display()}\n'
                f'Reassignment Reason: {reassignment_reason or "Not provided"}\n\n'
                f'Best regards,\nFSSHELPDESK Team'
            ),
            link=f'/call-logs/{call_log.id}',
            category='job_assignment',
            channels=getattr(settings, 'ASSIGNMENT_NOTIFICATION_CHANNELS', None),
        )

        serializer = CallLogDetailSerializer(call_log)
        return Response(
            {
                'message': f'Job reassigned to {chosen_technician.get_full_name() or chosen_technician.username}.',
                'job': serializer.data,
            },
            status=status.HTTP_200_OK,
        )
    
    @action(detail=True, methods=['post'])
    def update_status(self, request, pk=None):
        """Update job status"""
        call_log = self.get_object()
        if request.user.role == 'manager':
            raise PermissionDenied('Managers have read-only access on job cards.')
        if request.user.role == 'technician' and call_log.assigned_technician_id != request.user.id:
            raise PermissionDenied('Technicians can only update status for jobs assigned to them.')
        new_status = request.data.get('status')
        
        if new_status not in dict(CallLog.STATUS_CHOICES):
            return Response(
                {'error': 'Invalid status'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        old_status_code = call_log.status
        old_status = call_log.get_status_display()
        call_log.status = new_status
        resolution_notes = request.data.get('resolution_notes', '')
        resolution_date = request.data.get('resolution_date')
        resolution_time = request.data.get('resolution_time')
        time_start = request.data.get('time_start')
        time_finish = request.data.get('time_finish')
        billed_hours = request.data.get('billed_hours')
        
        if new_status == 'complete':
            missing_fields = []
            if not resolution_notes:
                missing_fields.append('resolution_notes')
            if not resolution_date:
                missing_fields.append('resolution_date')
            if not time_start:
                missing_fields.append('time_start')
            if not time_finish:
                missing_fields.append('time_finish')
            if not billed_hours:
                missing_fields.append('billed_hours')

            if missing_fields:
                return Response(
                    {'error': f'Required completion fields missing: {", ".join(missing_fields)}'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            call_log.completed_at = timezone.now()
            call_log.resolution_notes = resolution_notes
            call_log.resolution_date = resolution_date
            call_log.resolution_time = resolution_time or timezone.now().time()
            call_log.time_start = time_start
            call_log.time_finish = time_finish
            call_log.billed_hours = str(billed_hours)
        
        call_log.save()
        if (
            call_log.assigned_technician
            and old_status_code in self.active_job_statuses
            and call_log.status not in self.active_job_statuses
        ):
            assign_waiting_job_to_technician(
                technician=call_log.assigned_technician,
                actor=request.user,
                trigger='job_update_status',
            )
            assign_waiting_ticket_to_technician(
                technician=call_log.assigned_technician,
                actor=request.user,
                trigger='job_update_status',
            )
        
        # Log activity
        CallLogActivity.objects.create(
            call_log=call_log,
            user=request.user,
            activity_type='status_changed',
            description=f'Status changed from {old_status} to {call_log.get_status_display()}'
        )
        
        # Notify customer on completion
        if new_status == 'complete':
            if resolution_notes:
                EngineerComment.objects.create(
                    call_log=call_log,
                    engineer=request.user,
                    comment=resolution_notes
                )

            subject = f'Job Completed - {call_log.job_number}'
            greeting = f'Hello {call_log.customer_name or "there"}'
            details = [
                {'label': 'Job Number', 'value': call_log.job_number},
                {'label': 'Fault Type', 'value': call_log.get_fault_type_display()},
                {'label': 'Resolution Notes', 'value': call_log.resolution_notes or 'Completed'},
            ]
            portal_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
            html_message, plain_message = render_client_email(
                title='Job Completed',
                greeting=greeting,
                intro='Your job has been completed successfully.',
                details=details,
                cta_label='View Job',
                cta_url=f'{portal_url}/portal/client',
                note='Thank you for your business. Let us know if you need anything else.',
            )
            send_mail(
                subject=subject,
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[call_log.customer_email],
                fail_silently=True,
                html_message=html_message or None,
            )

            # If this customer has a portal account, raise in-app notification.
            customer_portal_users = User.objects.filter(
                role='user',
                email__iexact=call_log.customer_email,
                is_active=True,
            )
            self._create_in_app_notifications(
                recipients=customer_portal_users,
                title=f'Job Completed - {call_log.job_number}',
                message='Your job card has been marked as completed.',
                link='/portal',
            )

        # Configurable finance/admin event notifications for status changes.
        self._notify_job_status_event(
            call_log=call_log,
            old_status=old_status,
            new_status=call_log.get_status_display(),
            changed_by=request.user,
            request=request,
        )
        
        serializer = CallLogDetailSerializer(call_log)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def notify_customer(self, request, pk=None):
        """Manually notify customer about job completion"""
        call_log = self.get_object()
        
        subject = f'Job Update - {call_log.job_number}'
        greeting = f'Hello {call_log.customer_name or "there"}'
        details = [
            {'label': 'Job Number', 'value': call_log.job_number},
            {'label': 'Status', 'value': call_log.get_status_display()},
            {'label': 'Resolution Notes', 'value': call_log.resolution_notes or 'Update available'},
        ]
        portal_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
        html_message, plain_message = render_client_email(
            title='Job Update',
            greeting=greeting,
            intro='We have an update on your job.',
            details=details,
            cta_label='View Job',
            cta_url=f'{portal_url}/portal/client',
            note='Reply from your portal if you need any clarification.',
        )
        send_mail(
            subject=subject,
            message=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[call_log.customer_email],
            fail_silently=True,
            html_message=html_message or None,
        )
        
        return Response({'message': 'Customer notified successfully.'})

    @action(detail=True, methods=['post'])
    def send_invoice(self, request, pk=None):
        """
        Accounts/Admin mark invoice as sent and notify client via:
        1) Email
        2) In-portal notification (if client account exists)
        """
        if request.user.role not in ['accounts', 'admin']:
            raise PermissionDenied('Only Accounts or Admin can send invoice notifications.')

        call_log = self.get_object()
        if call_log.status != 'complete':
            return Response(
                {'error': 'Invoice notification can only be sent after job completion.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        note = (request.data.get('note') or '').strip()
        invoice_number = (call_log.invoice_number or '').strip() or 'Pending'

        completion_value = call_log.resolution_date or (timezone.localtime(call_log.completed_at).strftime('%d %b %Y') if call_log.completed_at else 'Completed')
        subject = f'Invoice Sent - {call_log.job_number}'
        greeting = f'Hello {call_log.customer_name or "there"}'
        details = [
            {'label': 'Job Number', 'value': call_log.job_number},
            {'label': 'Invoice Number', 'value': invoice_number},
            {'label': 'Amount Charged', 'value': f'{call_log.currency} {call_log.amount_charged}'},
            {'label': 'Completion Date', 'value': completion_value},
            {'label': 'Notes', 'value': note or 'N/A'},
        ]
        portal_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
        html_message, plain_message = render_client_email(
            title='Invoice Sent',
            greeting=greeting,
            intro='Your invoice has been sent for the completed job.',
            details=details,
            cta_label='View Job',
            cta_url=f'{portal_url}/portal/client',
            note='Please contact us if you need any clarification.',
        )
        send_mail(
            subject=subject,
            message=plain_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[call_log.customer_email],
            fail_silently=True,
            html_message=html_message or None,
        )

        customer_portal_users = User.objects.filter(
            role='user',
            email__iexact=call_log.customer_email,
            is_active=True,
        )
        self._create_in_app_notifications(
            recipients=customer_portal_users,
            title=f'Invoice Sent - {call_log.job_number}',
            message=(
                f'Invoice {invoice_number} has been sent for your completed job. '
                f'Amount: {call_log.currency} {call_log.amount_charged}.'
            ),
            link='/portal',
        )

        call_log.invoice_sent_at = timezone.now()
        call_log.invoice_sent_by = request.user
        call_log.invoice_sent_note = note
        call_log.save(update_fields=['invoice_sent_at', 'invoice_sent_by', 'invoice_sent_note', 'updated_at'])

        CallLogActivity.objects.create(
            call_log=call_log,
            user=request.user,
            activity_type='updated',
            description=(
                f'Invoice notification sent to client. '
                f'Invoice: {invoice_number}. Note: {note or "N/A"}.'
            ),
            metadata={
                'invoice_number': invoice_number,
                'amount_charged': str(call_log.amount_charged),
                'currency': call_log.currency,
            },
        )

        return Response({'message': 'Invoice notification sent to client via email and portal.'}, status=status.HTTP_200_OK)
    
    @action(detail=False, methods=['get'], permission_classes=[IsAccountsOrAdmin])
    def export_completed(self, request):
        """Export completed jobs to CSV"""
        jobs = CallLog.objects.filter(status='complete')
        
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="completed_jobs.csv"'
        
        writer = csv.writer(response)
        writer.writerow([
            'Job Number', 'Customer Name', 'Customer Email', 'Fault Type',
            'Full Amount', 'Amount Deposited', 'Balance Due', 'Amount Charged', 'Currency', 'ZIMRA Reference', 'Invoice Number',
            'Technician', 'Booking Date', 'Completed Date'
        ])
        
        for job in jobs:
            writer.writerow([
                job.job_number,
                job.customer_name,
                job.customer_email,
                job.get_fault_type_display(),
                job.full_amount,
                job.amount_deposited,
                job.balance_due,
                job.amount_charged,
                job.currency,
                job.zimra_reference,
                job.invoice_number,
                job.assigned_technician.get_full_name() if job.assigned_technician else '',
                job.booking_date,
                job.completed_at
            ])
        
        return response


class EngineerCommentViewSet(viewsets.ModelViewSet):
    """Engineer comments on call logs"""
    serializer_class = EngineerCommentSerializer
    permission_classes = (IsAuthenticated,)

    def _get_accessible_jobs(self):
        user = self.request.user
        if user.role in ['admin', 'manager', 'accounts']:
            return CallLog.objects.all()
        if user.role == 'technician':
            return CallLog.objects.all()
        if user.role == 'user':
            email = (user.email or '').strip()
            if not email:
                return CallLog.objects.none()
            return CallLog.objects.filter(
                Q(created_by=user) | Q(customer_email__iexact=email)
            )
        return CallLog.objects.none()
    
    def get_queryset(self):
        call_log_id = self.kwargs.get('calllog_pk')
        return EngineerComment.objects.filter(
            call_log_id=call_log_id,
            call_log__in=self._get_accessible_jobs()
        )
    
    def perform_create(self, serializer):
        call_log_id = self.kwargs.get('calllog_pk')
        call_log = self._get_accessible_jobs().filter(id=call_log_id).first()
        if not call_log:
            raise PermissionDenied('You are not allowed to comment on this job card.')
        if self.request.user.role == 'manager':
            raise PermissionDenied('Managers have read-only access on job cards.')

        if (
            self.request.user.role != 'user' and
            call_log.created_by_id == self.request.user.id and
            call_log.status != 'complete'
        ):
            raise PermissionDenied('Job creators can only comment after the job is completed.')

        if self.request.user.role == 'technician' and call_log.assigned_technician_id != self.request.user.id:
            raise PermissionDenied('Technicians can only comment on job cards assigned to them.')
        
        comment = serializer.save(
            call_log=call_log,
            engineer=self.request.user
        )
        
        # Log activity
        CallLogActivity.objects.create(
            call_log=call_log,
            user=self.request.user,
            activity_type='comment_added',
            description=f'{self.request.user.get_full_name()} added a comment'
        )

        if self.request.user.role == 'user':
            assigned = call_log.assigned_technician
            if assigned and assigned.is_active:
                message_preview = (comment.comment or '').strip()
                if len(message_preview) > 140:
                    message_preview = f'{message_preview[:137]}...'
                Notification.objects.create(
                    recipient=assigned,
                    title=f'Client Follow-up - {call_log.job_number}',
                    message=(
                        f'Client {self.request.user.get_full_name() or self.request.user.username} '
                        f'sent a follow-up on job {call_log.job_number}: \"{message_preview}\"'
                    ),
                    category='job_feedback',
                    link=f'/call-logs/{call_log.id}',
                )
        else:
            customer_portal_users = User.objects.filter(
                role='user',
                email__iexact=call_log.customer_email,
                is_active=True,
            )
            notifications = [
                Notification(
                    recipient=recipient,
                    title=f'Job Update - {call_log.job_number}',
                    message=(
                        f'{self.request.user.get_full_name() or self.request.user.username} '
                        f'added an update to your job card.'
                    ),
                    category='system',
                    link='/portal',
                )
                for recipient in customer_portal_users
            ]
            if notifications:
                Notification.objects.bulk_create(notifications)
