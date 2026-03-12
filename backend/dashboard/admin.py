from django.contrib import admin
from .models import ReportSchedule, RoutingRule


@admin.register(ReportSchedule)
class ReportScheduleAdmin(admin.ModelAdmin):
    list_display = ('name', 'interval', 'is_active', 'last_sent_at', 'created_by')
    list_filter = ('interval', 'is_active')
    search_fields = ('name',)


@admin.register(RoutingRule)
class RoutingRuleAdmin(admin.ModelAdmin):
    list_display = ('name', 'rule_type', 'match_value', 'strategy', 'priority', 'is_active', 'created_by')
    list_filter = ('rule_type', 'strategy', 'is_active', 'applies_to')
    search_fields = ('name', 'match_value')
    ordering = ('priority', 'name')
