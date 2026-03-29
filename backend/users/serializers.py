from rest_framework import serializers
from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from django.conf import settings
from .models import User, Department, ClientProfile, Client, LeaveRequest, Notification

MAX_AVATAR_SIZE = 2 * 1024 * 1024  # 2MB
ALLOWED_AVATAR_TYPES = {'image/jpeg', 'image/png', 'image/webp'}
ALLOWED_AVATAR_EXTS = {'.jpg', '.jpeg', '.png', '.webp'}


def _validate_avatar_file(value):
    if value is None:
        return value
    content_type = getattr(value, 'content_type', '')
    if content_type and content_type not in ALLOWED_AVATAR_TYPES:
        raise serializers.ValidationError('Avatar must be a JPG, PNG, or WebP image.')
    name = (getattr(value, 'name', '') or '').lower()
    if name and not any(name.endswith(ext) for ext in ALLOWED_AVATAR_EXTS):
        raise serializers.ValidationError('Avatar must be a JPG, PNG, or WebP image.')
    size = getattr(value, 'size', 0) or 0
    if size > MAX_AVATAR_SIZE:
        raise serializers.ValidationError('Avatar image must be 2MB or smaller.')
    return value


class DepartmentSerializer(serializers.ModelSerializer):
    manager_name = serializers.CharField(source='manager.get_full_name', read_only=True)
    
    class Meta:
        model = Department
        fields = [
            'id', 'name', 'description', 'email', 
            'manager', 'manager_name', 'is_active', 'created_at'
        ]
        read_only_fields = ['created_at']


class UserSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)
    full_name = serializers.CharField(source='get_full_name', read_only=True)
    activated_by_name = serializers.CharField(source='activated_by.get_full_name', read_only=True)
    avatar = serializers.ImageField(required=False, allow_null=True)
    
    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name', 'full_name',
            'role', 'phone', 'address', 'avatar', 'department', 'department_name',
            'is_activated', 'is_active', 'activated_at', 'activated_by', 'activated_by_name',
            'skills', 'is_on_duty', 'max_tickets', 'max_jobs', 'totp_enabled',
            'preferences', 'date_joined', 'created_at', 'updated_at'
        ]
        read_only_fields = [
            'is_activated', 'activated_at', 'activated_by',
            'date_joined', 'created_at', 'updated_at'
        ]
        extra_kwargs = {
            'password': {'write_only': True}
        }

    def validate_avatar(self, value):
        return _validate_avatar_file(value)


class ClientProfileSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    user_active = serializers.BooleanField(source='user.is_active', read_only=True)
    user_activated = serializers.BooleanField(source='user.is_activated', read_only=True)

    class Meta:
        model = ClientProfile
        fields = [
            'id',
            'user_id',
            'registration_full_name',
            'registration_email',
            'registration_phone',
            'registration_address',
            'registration_company_name',
            'registration_tin_number',
            'registration_username',
            'registration_role',
            'source_ip',
            'user_agent',
            'user_active',
            'user_activated',
            'created_at',
            'updated_at',
        ]


class ClientDirectorySerializer(serializers.ModelSerializer):
    account_manager_name = serializers.CharField(
        source='account_manager.get_full_name', read_only=True
    )

    class Meta:
        model = Client
        fields = [
            'id',
            'full_name',
            'email',
            'phone',
            'address',
            'company_name',
            'tin_number',
            'is_active',
            'is_vip',
            'vip_tier',
            'account_manager',
            'account_manager_name',
            'created_at',
            'updated_at',
        ]


class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = [
            'id',
            'title',
            'message',
            'category',
            'link',
            'is_read',
            'read_at',
            'created_at',
        ]
        read_only_fields = ['id', 'title', 'message', 'category', 'link', 'created_at', 'read_at']


class LeaveRequestSerializer(serializers.ModelSerializer):
    requester_name = serializers.CharField(source='requester.get_full_name', read_only=True)
    requester_email = serializers.EmailField(source='requester.email', read_only=True)
    reviewed_by_name = serializers.CharField(source='reviewed_by.get_full_name', read_only=True)
    total_days = serializers.SerializerMethodField()

    class Meta:
        model = LeaveRequest
        fields = [
            'id',
            'requester',
            'requester_name',
            'requester_email',
            'leave_type',
            'start_date',
            'end_date',
            'total_days',
            'reason',
            'contact_phone',
            'handover_notes',
            'status',
            'manager_notes',
            'reviewed_by',
            'reviewed_by_name',
            'reviewed_at',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'requester',
            'requester_name',
            'requester_email',
            'total_days',
            'reviewed_by',
            'reviewed_by_name',
            'reviewed_at',
            'created_at',
            'updated_at',
        ]

    def get_total_days(self, obj):
        if not obj.start_date or not obj.end_date:
            return 0
        return (obj.end_date - obj.start_date).days + 1

    def validate(self, attrs):
        start_date = attrs.get('start_date', getattr(self.instance, 'start_date', None))
        end_date = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({'end_date': 'End date cannot be before start date.'})
        return attrs


class RegisterSerializer(serializers.ModelSerializer):
    """
    Registration serializer - creates inactive users pending admin activation
    """
    password = serializers.CharField(
        write_only=True, 
        required=True, 
        validators=[validate_password]
    )
    password2 = serializers.CharField(write_only=True, required=True)
    company_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    tin_number = serializers.CharField(write_only=True, required=False, allow_blank=True)
    staff_code = serializers.CharField(write_only=True, required=False, allow_blank=True)
    
    class Meta:
        model = User
        fields = [
            'username', 'email', 'password', 'password2',
            'first_name', 'last_name', 'phone', 'address', 'role',
            'company_name', 'tin_number', 'staff_code'
        ]
    
    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({"password": "Password fields didn't match."})

        # Public registrations are client-only unless a staff access code is provided.
        # Staff accounts can always be created by admins via the admin UI.
        allowed_roles = ['admin', 'technician', 'manager', 'accounts', 'user']
        request = self.context.get('request')
        is_admin_actor = bool(
            request
            and getattr(request, 'user', None)
            and request.user.is_authenticated
            and request.user.role == 'admin'
        )
        if is_admin_actor:
            if attrs.get('role') not in allowed_roles:
                attrs['role'] = 'user'
        else:
            requested_role = attrs.get('role') or 'user'
            staff_self_roles = ['technician', 'manager', 'accounts']
            if requested_role in staff_self_roles:
                staff_code = (attrs.get('staff_code') or '').strip()
                expected_code = getattr(settings, 'STAFF_REGISTRATION_CODE', '') or ''
                if not expected_code:
                    raise serializers.ValidationError({'staff_code': 'Staff registration is currently disabled.'})
                if staff_code != expected_code:
                    raise serializers.ValidationError({'staff_code': 'Invalid staff access code.'})
                attrs['role'] = requested_role
            else:
                attrs['role'] = 'user'
        if attrs.get('role') not in allowed_roles:
            attrs['role'] = 'user'

        if attrs.get('role') == 'user':
            company_name = (attrs.get('company_name') or '').strip()
            tin_number = (attrs.get('tin_number') or '').strip()
            errors = {}
            if not company_name:
                errors['company_name'] = 'Company name is required for client registration.'
            if not tin_number:
                errors['tin_number'] = 'TIN number is required for client registration.'
            if errors:
                raise serializers.ValidationError(errors)
        
        return attrs
    
    def create(self, validated_data):
        validated_data.pop('password2')
        password = validated_data.pop('password')
        validated_data.pop('staff_code', None)

        role = validated_data.get('role', 'user')
        is_client = role == 'user'

        company_name = (validated_data.pop('company_name', '') or '').strip()
        tin_number = (validated_data.pop('tin_number', '') or '').strip()

        # All new registrations require admin activation.
        user = User.objects.create(
            **validated_data,
            is_active=False,
            is_activated=False
        )
        user.set_password(password)
        user.save()

        if is_client:
            request = self.context.get('request')
            source_ip = None
            user_agent = ''
            if request:
                xff = (request.META.get('HTTP_X_FORWARDED_FOR') or '').split(',')[0].strip()
                source_ip = xff or request.META.get('REMOTE_ADDR')
                user_agent = request.META.get('HTTP_USER_AGENT', '') or ''

            ClientProfile.objects.update_or_create(
                user=user,
                defaults={
                    'registration_email': user.email,
                    'registration_phone': user.phone or '',
                    'registration_address': user.address or '',
                    'registration_username': user.username,
                    'registration_full_name': user.get_full_name() or '',
                    'registration_company_name': company_name,
                    'registration_tin_number': tin_number,
                    'registration_role': user.role,
                    'source_ip': source_ip,
                    'user_agent': user_agent,
                }
            )

            Client.objects.update_or_create(
                email=user.email,
                defaults={
                    'user': user,
                    'full_name': user.get_full_name() or '',
                    'phone': user.phone or '',
                    'address': user.address or '',
                    'company_name': company_name,
                    'tin_number': tin_number,
                }
            )
        
        return user


class UserActivationSerializer(serializers.Serializer):
    """Activate user account"""
    user_id = serializers.IntegerField()
    
    def validate_user_id(self, value):
        try:
            user = User.objects.get(id=value)
            if user.is_activated:
                raise serializers.ValidationError("User is already activated.")
        except User.DoesNotExist:
            raise serializers.ValidationError("User not found.")
        return value
    
    def save(self):
        user = User.objects.get(id=self.validated_data['user_id'])
        admin_user = self.context['request'].user
        user.activate(admin_user)
        return user


class UserProfileSerializer(serializers.ModelSerializer):
    """User profile with full details"""
    department_details = DepartmentSerializer(source='department', read_only=True)
    avatar = serializers.ImageField(required=False, allow_null=True)
    
    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'first_name', 'last_name',
            'role', 'phone', 'address', 'avatar', 
            'department', 'department_details', 'preferences',
            'is_activated', 'is_active', 'date_joined', 'created_at'
        ]
        read_only_fields = [
            'username', 'email', 'role', 'is_activated', 
            'is_active', 'date_joined', 'created_at'
        ]

    def validate_avatar(self, value):
        return _validate_avatar_file(value)


class PasswordChangeSerializer(serializers.Serializer):
    """Change password for authenticated users"""
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True, validators=[validate_password])
    new_password2 = serializers.CharField(required=True)
    
    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password2']:
            raise serializers.ValidationError({"new_password": "Password fields didn't match."})
        return attrs
    
    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError("Old password is incorrect.")
        return value
    
    def save(self):
        user = self.context['request'].user
        user.set_password(self.validated_data['new_password'])
        user.save()
        return user
