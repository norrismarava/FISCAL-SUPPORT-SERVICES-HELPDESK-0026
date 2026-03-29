from rest_framework import generics, viewsets, status
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAdminUser
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.views import APIView
from django.contrib.auth import get_user_model
from django.db import models
from django.db.models import Q
from django.core.mail import send_mail, EmailMultiAlternatives
from django.template.loader import render_to_string
from django.template import TemplateDoesNotExist, TemplateSyntaxError
from django.utils.html import strip_tags
from django.utils import timezone
import logging
from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError

from tickets.models import SupportTicket
from callogs.models import CallLog
from quotations.models import Quotation

from .models import Department, ClientProfile, Client, LeaveRequest, Notification
from .serializers import (
    UserSerializer, RegisterSerializer, UserProfileSerializer,
    UserActivationSerializer, PasswordChangeSerializer, DepartmentSerializer,
    ClientProfileSerializer,
    ClientDirectorySerializer,
    NotificationSerializer,
    LeaveRequestSerializer,
)
from .permissions import IsAdmin, IsAdminOrManager
from django.utils import timezone
try:
    from backend.email_utils import render_client_email
except ModuleNotFoundError:
    from email_utils import render_client_email

User = get_user_model()
ACTIVATABLE_ROLES = ['technician', 'accounts', 'manager', 'admin', 'user']
MANAGER_ACTIVATABLE_ROLES = ['technician', 'accounts']
logger = logging.getLogger(__name__)


def _safe_render_email(template_name, context, fallback_text=''):
    try:
        html_message = render_to_string(template_name, context)
        plain_message = strip_tags(html_message)
        return html_message, plain_message
    except (TemplateDoesNotExist, TemplateSyntaxError):
        return '', fallback_text or 'Notification'


def _verify_recaptcha_token(token):
    """
    Validate reCAPTCHA token when a secret is configured.
    Returns True when validation passes or reCAPTCHA is not configured.
    """
    secret_key = (getattr(settings, 'RECAPTCHA_SECRET_KEY', '') or '').strip()
    placeholders = {'', 'your-recaptcha-secret-key', 'test', 'skip'}
    if secret_key.lower() in placeholders:
        return True

    if not token:
        return False

    try:
        import requests
        verify_url = 'https://www.google.com/recaptcha/api/siteverify'
        response = requests.post(
            verify_url,
            data={'secret': secret_key, 'response': token},
            timeout=5,
        )
        result = response.json()
    except Exception:
        # Fail open to avoid blocking when Google is unreachable.
        return True

    return bool(result.get('success'))


class RegisterView(generics.CreateAPIView):
    """
    User registration endpoint - Creates inactive users pending admin activation
    """
    queryset = User.objects.all()
    permission_classes = (AllowAny,)
    serializer_class = RegisterSerializer
    
    def perform_create(self, serializer):
        user = serializer.save()

        # All registrations require admin review/activation.
        if user.role in ACTIVATABLE_ROLES:
            admins = User.objects.filter(role='admin', is_active=True)
            admin_emails = [admin.email for admin in admins]
            if admin_emails:
                profile = getattr(user, 'client_profile', None)
                context = {
                    'full_name': user.get_full_name() or user.username,
                    'email': user.email,
                    'company_name': getattr(profile, 'registration_company_name', '') if profile else '',
                    'tin_number': getattr(profile, 'registration_tin_number', '') if profile else '',
                    'admin_url': f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')}/admin",
                    'logo_url': getattr(settings, 'EMAIL_LOGO_URL', ''),
                    'year': timezone.now().year,
                }
                fallback_text = (
                    'New registration awaiting activation.\n\n'
                    f'Name: {context["full_name"]}\n'
                    f'Email: {context["email"]}\n'
                    f'Company: {context["company_name"]}\n'
                    f'TIN: {context["tin_number"]}\n'
                    f'Admin Portal: {context["admin_url"]}\n'
                )
                html_message, plain_message = _safe_render_email(
                    'emails/new_registration_admin.html',
                    context,
                    fallback_text=fallback_text,
                )
                try:
                    send_mail(
                        subject='New Registration - Awaiting Activation',
                        message=plain_message,
                        from_email=settings.DEFAULT_FROM_EMAIL,
                        recipient_list=admin_emails,
                        fail_silently=True,
                        html_message=html_message or None,
                    )
                except Exception:
                    pass
        
        return user


class ClientPortalSummaryView(APIView):
    """
    Client-only summary dashboard endpoint.
    Returns recent tickets, jobs, quotations, and people who assisted.
    """
    permission_classes = (IsAuthenticated,)

    def get(self, request):
        if request.user.role != 'user':
            raise PermissionDenied('Only client users can access the portal summary.')

        email = (request.user.email or '').strip().lower()
        client = (
            Client.objects.filter(user=request.user).first()
            or Client.objects.filter(email__iexact=email).first()
        )

        base_ticket_qs = SupportTicket.objects.filter(Q(user=request.user) | Q(email__iexact=email))
        base_job_qs = CallLog.objects.filter(customer_email__iexact=email)
        base_quote_qs = Quotation.objects.filter(
            models.Q(client_email__iexact=email) | models.Q(client_email__icontains=email)
        )

        tickets_qs = (
            base_ticket_qs
            .select_related('assigned_to')
            .prefetch_related('comments__author')
            .order_by('-created_at')[:10]
        )
        jobs_qs = (
            base_job_qs
            .select_related('assigned_technician', 'created_by')
            .order_by('-created_at')[:10]
        )
        quotes_qs = (
            base_quote_qs
            .select_related('created_by')
            .order_by('-created_at')[:10]
        )

        tech_names = set()
        job_creators = set()

        tickets = []
        for ticket in tickets_qs:
            helped = []
            seen = set()
            if ticket.assigned_to and ticket.assigned_to.role in ['technician', 'manager', 'admin']:
                name = ticket.assigned_to.get_full_name() or ticket.assigned_to.username
                if name:
                    seen.add(name)
                    helped.append(name)
            for comment in ticket.comments.select_related('author').all():
                author = comment.author
                if author and author.role in ['technician', 'manager', 'admin']:
                    name = author.get_full_name() or author.username
                    if name and name not in seen:
                        seen.add(name)
                        helped.append(name)
            for name in helped:
                tech_names.add(name)

            tickets.append({
                'id': ticket.id,
                'ticket_number': ticket.ticket_number,
                'subject': ticket.subject or ticket.company_name or 'Support Ticket',
                'status': ticket.status,
                'priority': ticket.priority,
                'assigned_to_name': ticket.assigned_to.get_full_name() if ticket.assigned_to else None,
                'technicians_helped': helped,
                'created_at': ticket.created_at,
                'updated_at': ticket.updated_at,
                'solved_at': ticket.solved_at,
                'reopened_at': ticket.reopened_at,
            })

        jobs = []
        for job in jobs_qs:
            assigned_name = job.assigned_technician.get_full_name() if job.assigned_technician else None
            creator_name = job.created_by.get_full_name() if job.created_by else None
            if assigned_name:
                tech_names.add(assigned_name)
            if creator_name:
                job_creators.add(creator_name)
            jobs.append({
                'id': job.id,
                'job_number': job.job_number,
                'customer_name': job.customer_name,
                'fault_type': job.get_fault_type_display() if job.fault_type else '',
                'status': job.status,
                'assigned_technician_name': assigned_name,
                'created_by_name': creator_name,
                'booking_date': job.booking_date,
                'created_at': job.created_at,
                'completed_at': job.completed_at,
                'resolution_date': job.resolution_date,
                'resolution_time': job.resolution_time,
            })

        quotations = [
            {
                'id': q.id,
                'reference': q.reference,
                'status': q.status,
                'currency': q.currency,
                'total_amount': q.total_amount,
                'created_by_name': q.created_by.get_full_name() if q.created_by else None,
                'sent_at': q.sent_at,
                'created_at': q.created_at,
            }
            for q in quotes_qs
        ]

        return Response({
            'client': {
                'name': client.full_name if client else request.user.get_full_name(),
                'email': email,
                'phone': client.phone if client else request.user.phone,
                'company_name': client.company_name if client else None,
                'tin_number': client.tin_number if client else None,
            },
            'counts': {
                'tickets': base_ticket_qs.count(),
                'jobs': base_job_qs.count(),
                'quotations': base_quote_qs.count(),
            },
            'technicians_helped': sorted(tech_names),
            'job_creators': sorted(job_creators),
            'tickets': tickets,
            'jobs': jobs,
            'quotations': quotations,
        })


class UserProfileView(generics.RetrieveUpdateAPIView):
    """
    Get and update authenticated user's profile
    """
    permission_classes = (IsAuthenticated,)
    serializer_class = UserProfileSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    
    def get_object(self):
        return self.request.user


class PasswordChangeView(generics.GenericAPIView):
    """
    Change password for authenticated users
    """
    permission_classes = (IsAuthenticated,)
    serializer_class = PasswordChangeSerializer
    
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        
        return Response({
            'message': 'Password changed successfully.'
        }, status=status.HTTP_200_OK)


class PasswordResetRequestView(APIView):
    """
    Send a password reset email for any user (client or staff).
    Always returns a generic success response to avoid user enumeration.
    """
    permission_classes = (AllowAny,)

    def post(self, request):
        email = (request.data.get('email') or '').strip().lower()
        if not email:
            return Response({'error': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)

        recaptcha_token = request.data.get('recaptcha_token') or ''
        if not _verify_recaptcha_token(recaptcha_token):
            return Response({'error': 'reCAPTCHA verification failed.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email__iexact=email).first()
        if user:
            token = default_token_generator.make_token(user)
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
            reset_url = f'{frontend_url}/reset-password?uid={uid}&token={token}'
            greeting = f'Hello {user.get_full_name() or user.username or "there"}'
            details = [
                {'label': 'Account Email', 'value': user.email},
                {'label': 'Role', 'value': user.get_role_display() if hasattr(user, "get_role_display") else user.role},
            ]
            html_message, plain_message = render_client_email(
                title='Reset Your Password',
                greeting=greeting,
                intro='We received a request to reset your password.',
                details=details,
                cta_label='Reset Password',
                cta_url=reset_url,
                note='If you did not request a reset, please ignore this email.',
            )

            try:
                from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', '') or getattr(settings, 'EMAIL_HOST_USER', '')
                message = EmailMultiAlternatives(
                    subject='Password Reset Request',
                    body=plain_message,
                    from_email=from_email,
                    to=[user.email],
                )
                if html_message:
                    message.attach_alternative(html_message, 'text/html')
                message.send(fail_silently=False)
            except Exception as exc:
                logger.exception('Password reset email failed to send')
                return Response(
                    {'error': 'Unable to send password reset email right now. Please contact support.'},
                    status=status.HTTP_500_INTERNAL_SERVER_ERROR,
                )

        return Response({
            'message': 'If an account exists for that email, a password reset link has been sent.'
        }, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    """
    Confirm password reset using uid + token.
    """
    permission_classes = (AllowAny,)

    def post(self, request):
        uid = (request.data.get('uid') or '').strip()
        token = (request.data.get('token') or '').strip()
        password = request.data.get('password') or ''
        confirm = request.data.get('confirm_password') or request.data.get('confirm') or ''

        if not uid or not token:
            return Response({'error': 'Invalid or missing reset token.'}, status=status.HTTP_400_BAD_REQUEST)
        if not password:
            return Response({'error': 'New password is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if confirm and password != confirm:
            return Response({'error': 'Passwords do not match.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user_id = force_str(urlsafe_base64_decode(uid))
            user = User.objects.filter(pk=user_id).first()
        except Exception:
            user = None

        if not user or not default_token_generator.check_token(user, token):
            return Response({'error': 'The reset link is invalid or has expired.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            validate_password(password, user=user)
        except DjangoValidationError as exc:
            return Response({'error': exc.messages}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(password)
        user.save(update_fields=['password'])
        return Response({'message': 'Password reset successfully. You can now sign in.'}, status=status.HTTP_200_OK)


class UserViewSet(viewsets.ModelViewSet):
    """
    User management endpoints.
    """
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = (IsAuthenticated, IsAdmin)
    filterset_fields = ['role', 'is_activated', 'is_active', 'department']
    search_fields = ['username', 'email', 'first_name', 'last_name']
    ordering_fields = ['created_at', 'username']
    ordering = ['-created_at']

    def get_permissions(self):
        """
        Managers can view users and activate/deactivate permitted internal accounts.
        All other user-management operations remain admin-only.
        """
        if self.action == 'technicians':
            permission_classes = [IsAuthenticated]
        elif self.action in ['list', 'retrieve', 'pending_activation', 'activate', 'deactivate', 'clients']:
            permission_classes = [IsAuthenticated, IsAdminOrManager]
        elif self.action == 'client_directory':
            permission_classes = [IsAuthenticated]
        else:
            permission_classes = [IsAuthenticated, IsAdmin]
        return [permission() for permission in permission_classes]
    
    @action(detail=False, methods=['get'])
    def pending_activation(self, request):
        """Get users pending activation"""
        roles = request.query_params.getlist('role') or request.query_params.getlist('role[]')
        if not roles:
            roles = ACTIVATABLE_ROLES
        if request.user.role == 'manager':
            roles = [role for role in roles if role in MANAGER_ACTIVATABLE_ROLES]
        users = User.objects.filter(is_activated=False, role__in=roles)
        serializer = self.get_serializer(users, many=True)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def activate(self, request, pk=None):
        """Activate a user account"""
        user = self.get_object()

        if user.role not in ACTIVATABLE_ROLES:
            return Response(
                {'error': f'Only {", ".join(ACTIVATABLE_ROLES)} users can be activated from this workflow.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if request.user.role == 'manager' and user.role not in MANAGER_ACTIVATABLE_ROLES:
            return Response(
                {'error': 'Managers can only activate technician and accounts users.'},
                status=status.HTTP_403_FORBIDDEN
            )
        
        if user.is_active and user.is_activated:
            return Response(
                {'error': 'User is already activated.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        user.activate(request.user)
        
        # Send activation email to user
        context = {
            'full_name': user.get_full_name(),
            'login_url': f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')}/login",
            'support_email': settings.DEFAULT_FROM_EMAIL,
            'logo_url': getattr(settings, 'EMAIL_LOGO_URL', ''),
            'year': timezone.now().year,
        }
        fallback_text = (
            f'Hello {context.get("full_name") or "there"},\n\n'
            'Your client account has been approved. You can now sign in:\n'
            f'{context.get("login_url")}\n\n'
            f'If you have questions, contact support at {context.get("support_email")}.\n'
        )
        html_message, plain_message = _safe_render_email(
            'emails/activation.html',
            context,
            fallback_text=fallback_text,
        )
        try:
            send_mail(
                subject='Your Account Has Been Activated',
                message=plain_message,
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
                html_message=html_message or None,
            )
        except Exception:
            pass
        
        serializer = self.get_serializer(user)
        return Response(serializer.data)
    
    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        """Deactivate a user account"""
        user = self.get_object()
        if request.user.id == user.id:
            return Response(
                {'error': 'You cannot deactivate your own account.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        if request.user.role == 'manager' and user.role not in MANAGER_ACTIVATABLE_ROLES:
            return Response(
                {'error': 'Managers can only deactivate technician and accounts users.'},
                status=status.HTTP_403_FORBIDDEN
            )
        user.is_active = False
        user.save(update_fields=['is_active'])
        
        serializer = self.get_serializer(user)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'], permission_classes=[IsAuthenticated])
    def technicians(self, request):
        """Get all technicians for assignment"""
        if request.user.role not in ['admin', 'manager', 'accounts', 'technician']:
            return Response(
                {'error': 'You are not allowed to view technicians.'},
                status=status.HTTP_403_FORBIDDEN
            )

        technicians = User.objects.filter(
            role__in=['technician', 'admin'],
            is_active=True
        )
        serializer = self.get_serializer(technicians, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def clients(self, request):
        """List registered client profiles for managers and admins."""
        queryset = ClientProfile.objects.select_related('user').all()
        serializer = ClientProfileSerializer(queryset, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def client_directory(self, request):
        """
        Search canonical client records for fast job/ticket autofill.
        Accessible to authenticated users.
        """
        query = (request.query_params.get('q') or '').strip()
        limit = request.query_params.get('limit', 20)
        try:
            limit = int(limit)
        except (TypeError, ValueError):
            limit = 20
        limit = max(1, min(limit, 100))

        queryset = Client.objects.filter(is_active=True)
        if query:
            queryset = queryset.filter(
                models.Q(full_name__icontains=query)
                | models.Q(company_name__icontains=query)
                | models.Q(email__icontains=query)
                | models.Q(phone__icontains=query)
            )

        queryset = queryset.order_by('company_name', 'full_name', 'email')[:limit]
        serializer = ClientDirectorySerializer(queryset, many=True)
        return Response(serializer.data)


class DepartmentViewSet(viewsets.ModelViewSet):
    """
    CRUD operations for departments
    """
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    permission_classes = (IsAuthenticated,)
    filterset_fields = ['is_active']
    search_fields = ['name']


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Authenticated user notifications for bell/dropdown.
    """
    serializer_class = NotificationSerializer
    permission_classes = (IsAuthenticated,)
    ordering = ['-created_at']

    def get_queryset(self):
        return self.request.user.notifications.all()

    @action(detail=False, methods=['get'])
    def unread_count(self, request):
        count = self.get_queryset().filter(is_read=False).count()
        return Response({'count': count})

    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        if not notification.is_read:
            notification.is_read = True
            notification.read_at = timezone.now()
            notification.save(update_fields=['is_read', 'read_at'])
        serializer = self.get_serializer(notification)
        return Response(serializer.data)

    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        now = timezone.now()
        self.get_queryset().filter(is_read=False).update(is_read=True, read_at=now)
        return Response({'message': 'All notifications marked as read.'}, status=status.HTTP_200_OK)


class LeaveRequestViewSet(viewsets.ModelViewSet):
    """
    Leave requests:
    - Staff users create their own requests.
    - Managers/Admins can see all and review status.
    """
    serializer_class = LeaveRequestSerializer
    permission_classes = (IsAuthenticated,)
    filterset_fields = ['status', 'leave_type']
    search_fields = ['requester__first_name', 'requester__last_name', 'requester__email', 'reason']
    ordering_fields = ['created_at', 'start_date', 'end_date', 'status']
    ordering = ['-created_at']

    def get_queryset(self):
        user = self.request.user
        queryset = LeaveRequest.objects.select_related('requester', 'reviewed_by').all()
        if user.role in ['admin', 'manager']:
            return queryset
        return queryset.filter(requester=user)

    def perform_create(self, serializer):
        requester = self.request.user
        if requester.role == 'user':
            raise PermissionDenied('Client users cannot submit internal leave requests.')

        leave_request = serializer.save(
            requester=requester,
            status='pending',
            manager_notes='',
            reviewed_by=None,
            reviewed_at=None,
        )

        manager_recipients = User.objects.filter(
            role='manager',
            is_active=True,
            is_activated=True,
        )
        if not manager_recipients.exists():
            manager_recipients = User.objects.filter(
                role='admin',
                is_active=True,
                is_activated=True,
            )

        notifications = [
            Notification(
                recipient=recipient,
                title='New Leave Request',
                message=(
                    f'{requester.get_full_name() or requester.username} submitted '
                    f'a {leave_request.get_leave_type_display().lower()} request '
                    f'for {leave_request.start_date} to {leave_request.end_date}.'
                ),
                category='system',
                link='/profile',
            )
            for recipient in manager_recipients
            if recipient.id != requester.id
        ]
        if notifications:
            Notification.objects.bulk_create(notifications)

    def perform_update(self, serializer):
        user = self.request.user
        instance = self.get_object()

        if user.role not in ['admin', 'manager']:
            raise PermissionDenied('Only managers or admins can review leave requests.')

        previous_status = instance.status
        incoming_status = serializer.validated_data.get('status', instance.status)
        manager_notes = (serializer.validated_data.get('manager_notes', instance.manager_notes) or '').strip()

        if incoming_status in ['approved', 'rejected'] and not manager_notes:
            raise ValidationError({'manager_notes': 'Manager comment is required when approving or rejecting leave.'})

        leave_request = serializer.save(manager_notes=manager_notes)
        if leave_request.status != previous_status and leave_request.status in ['approved', 'rejected', 'cancelled']:
            leave_request.reviewed_by = user
            leave_request.reviewed_at = timezone.now()
            leave_request.save(update_fields=['reviewed_by', 'reviewed_at', 'updated_at'])

            note_suffix = f' Comment: {manager_notes}' if manager_notes else ''
            Notification.objects.create(
                recipient=leave_request.requester,
                title='Leave Request Update',
                message=(
                    f'Your leave request ({leave_request.start_date} to {leave_request.end_date}) '
                    f'was {leave_request.status}.{note_suffix}'
                ),
                category='system',
                link='/profile',
            )

            # For approved sick leave, notify all internal staff of availability impact
            # without exposing manager notes/private comments.
            if leave_request.status == 'approved' and leave_request.leave_type == 'sick':
                staff_recipients = User.objects.filter(
                    role__in=['admin', 'manager', 'technician', 'accounts'],
                    is_active=True,
                    is_activated=True,
                ).exclude(id__in=[leave_request.requester_id, user.id])

                requester_name = leave_request.requester.get_full_name() or leave_request.requester.username
                broadcast_notifications = [
                    Notification(
                        recipient=recipient,
                        title='Staff Availability Notice',
                        message=(
                            f'{requester_name} is on approved sick leave '
                            f'from {leave_request.start_date} to {leave_request.end_date}.'
                        ),
                        category='system',
                        link='/profile',
                    )
                    for recipient in staff_recipients
                ]
                if broadcast_notifications:
                    Notification.objects.bulk_create(broadcast_notifications)


class ClientViewSet(viewsets.ModelViewSet):
    """
    CRUD for customer contacts (Client model).
    Accessible to admin, manager, and accounts roles.
    """
    serializer_class = ClientDirectorySerializer
    permission_classes = (IsAuthenticated,)

    @action(detail=False, methods=['post'], url_path='toggle_duty')
    def toggle_duty(self, request):
        """
        Agents toggle their own on-duty status.
        POST /api/users/toggle_duty/   body: {"is_on_duty": true|false}
        """
        user = request.user
        if user.role not in ['technician', 'admin', 'manager']:
            raise PermissionDenied('Only technicians/admins/managers can change duty status.')
        is_on_duty = request.data.get('is_on_duty')
        if is_on_duty is None:
            # Toggle if not provided explicitly
            is_on_duty = not user.is_on_duty
        else:
            is_on_duty = bool(is_on_duty)
        User.objects.filter(id=user.id).update(is_on_duty=is_on_duty)
        status_label = 'ON DUTY' if is_on_duty else 'OFF DUTY'
        return Response({'is_on_duty': is_on_duty, 'message': f'You are now {status_label}.'})

    @action(detail=True, methods=['patch'], url_path='update_skills')
    def update_skills(self, request, pk=None):
        """
        Admin/manager update a technician's skills list.
        PATCH /api/users/{id}/update_skills/   body: {"skills": ["networking", "printers"]}
        """
        if request.user.role not in ['admin', 'manager']:
            raise PermissionDenied('Only admin or manager can update skills.')
        target = User.objects.filter(id=pk).first()
        if not target:
            return Response({'error': 'User not found.'}, status=404)
        skills = request.data.get('skills', [])
        if not isinstance(skills, list):
            return Response({'error': 'skills must be a list.'}, status=400)
        target.skills = [str(s).strip().lower() for s in skills if str(s).strip()]
        max_tickets = request.data.get('max_tickets')
        max_jobs = request.data.get('max_jobs')
        if max_tickets is not None:
            target.max_tickets = int(max_tickets) if max_tickets else None
        if max_jobs is not None:
            target.max_jobs = int(max_jobs) if max_jobs else None
        target.save(update_fields=['skills', 'max_tickets', 'max_jobs', 'updated_at'])
        from .serializers import UserSerializer
        return Response(UserSerializer(target).data)

    def get_queryset(self):
        user = self.request.user
        if user.role not in ['admin', 'manager', 'accounts']:
            raise PermissionDenied('Only admin, manager, or accounts users can access contacts.')
        qs = Client.objects.all().order_by('-created_at')
        search = self.request.query_params.get('search', '').strip()
        if search:
            qs = qs.filter(
                models.Q(full_name__icontains=search) |
                models.Q(email__icontains=search) |
                models.Q(phone__icontains=search) |
                models.Q(company_name__icontains=search)
            )
        is_active = self.request.query_params.get('is_active')
        if is_active is not None:
            qs = qs.filter(is_active=is_active in ('true', '1', 'True'))
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        if user.role not in ['admin', 'manager', 'accounts']:
            raise PermissionDenied('Only admin, manager, or accounts users can create contacts.')
        serializer.save()

    def perform_update(self, serializer):
        user = self.request.user
        if user.role not in ['admin', 'manager', 'accounts']:
            raise PermissionDenied('Only admin, manager, or accounts users can update contacts.')
        serializer.save()

    def perform_destroy(self, instance):
        user = self.request.user
        if user.role not in ['admin', 'manager']:
            raise PermissionDenied('Only admin or manager can delete contacts.')
        instance.delete()
