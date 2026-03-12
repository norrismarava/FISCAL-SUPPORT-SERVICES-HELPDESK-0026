from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend

from .models import WorkflowRule, WorkflowExecution
from .serializers import WorkflowRuleSerializer, WorkflowExecutionSerializer

MANAGE_ROLES = {'admin', 'manager'}


class WorkflowRuleViewSet(viewsets.ModelViewSet):
    serializer_class = WorkflowRuleSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['trigger_event', 'is_active']
    search_fields = ['name', 'description']
    ordering_fields = ['run_order', 'created_at']
    ordering = ['run_order', 'created_at']

    def get_queryset(self):
        if self.request.user.role not in MANAGE_ROLES and self.request.user.role != 'technician':
            raise PermissionDenied('Insufficient permissions.')
        return WorkflowRule.objects.all()

    def perform_create(self, serializer):
        if self.request.user.role not in MANAGE_ROLES:
            raise PermissionDenied('Only admins and managers can create workflow rules.')
        serializer.save(created_by=self.request.user)

    def perform_update(self, serializer):
        if self.request.user.role not in MANAGE_ROLES:
            raise PermissionDenied('Only admins and managers can edit workflow rules.')
        serializer.save()

    def perform_destroy(self, instance):
        if self.request.user.role not in MANAGE_ROLES:
            raise PermissionDenied('Only admins and managers can delete workflow rules.')
        instance.delete()

    @action(detail=True, methods=['post'], url_path='toggle')
    def toggle(self, request, pk=None):
        if request.user.role not in MANAGE_ROLES:
            raise PermissionDenied('Only admins and managers can toggle rules.')
        rule = self.get_object()
        rule.is_active = not rule.is_active
        rule.save(update_fields=['is_active', 'updated_at'])
        return Response({'id': rule.id, 'is_active': rule.is_active})

    @action(detail=False, methods=['get'], url_path='meta')
    def meta(self, request):
        """Return all available trigger/condition/action choices."""
        return Response({
            'triggers': [{'value': k, 'label': v} for k, v in WorkflowRule.TRIGGER_CHOICES],
            'condition_fields': [{'value': k, 'label': v} for k, v in WorkflowRule.CONDITION_FIELD_CHOICES],
            'condition_operators': [{'value': k, 'label': v} for k, v in WorkflowRule.CONDITION_OPERATOR_CHOICES],
            'action_types': [{'value': k, 'label': v} for k, v in WorkflowRule.ACTION_TYPE_CHOICES],
        })


class WorkflowExecutionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = WorkflowExecutionSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend, filters.OrderingFilter]
    filterset_fields = ['rule', 'ticket', 'trigger_event', 'result']
    ordering_fields = ['executed_at']
    ordering = ['-executed_at']

    def get_queryset(self):
        if self.request.user.role not in MANAGE_ROLES:
            raise PermissionDenied('Insufficient permissions.')
        return WorkflowExecution.objects.select_related('rule', 'ticket').all()
