from django.contrib import admin
from .models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = ['timestamp', 'user_repr', 'action', 'object_type', 'object_id', 'object_repr', 'field_name']
    list_filter = ['action', 'object_type', 'timestamp']
    search_fields = ['user_repr', 'object_repr', 'field_name', 'old_value', 'new_value']
    readonly_fields = [f.name for f in AuditLog._meta.get_fields()]
    ordering = ['-timestamp']

    def has_add_permission(self, request): return False
    def has_change_permission(self, request, obj=None): return False
    def has_delete_permission(self, request, obj=None): return False
