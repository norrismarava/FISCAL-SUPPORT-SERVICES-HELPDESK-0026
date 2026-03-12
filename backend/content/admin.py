from django.contrib import admin
from .models import (
    Announcement, BlogCategory, BlogPost, FAQ, FAQCategory,
    Service, ServiceResource, ForumCategory, ForumTopic,
)

admin.site.register(BlogCategory)
admin.site.register(BlogPost)
admin.site.register(FAQCategory)
admin.site.register(FAQ)
admin.site.register(Service)
admin.site.register(ServiceResource)


@admin.register(Announcement)
class AnnouncementAdmin(admin.ModelAdmin):
    list_display = ('title', 'type', 'priority', 'is_published', 'published_at', 'updated_at')
    list_filter = ('type', 'priority', 'is_published')
    search_fields = ('title', 'message')


@admin.register(ForumCategory)
class ForumCategoryAdmin(admin.ModelAdmin):
    list_display  = ('name', 'icon', 'order', 'is_active', 'created_at')
    list_filter   = ('is_active', 'icon')
    search_fields = ('name', 'description')
    ordering      = ('order', 'name')


@admin.register(ForumTopic)
class ForumTopicAdmin(admin.ModelAdmin):
    list_display  = ('title', 'category', 'author_name', 'is_published', 'view_count', 'created_at')
    list_filter   = ('is_published', 'category')
    search_fields = ('title', 'content', 'author_name', 'author_email')
    ordering      = ('-created_at',)
    actions       = ['publish_topics', 'unpublish_topics']

    def publish_topics(self, request, queryset):
        queryset.update(is_published=True)
    publish_topics.short_description = 'Publish selected topics'

    def unpublish_topics(self, request, queryset):
        queryset.update(is_published=False)
    unpublish_topics.short_description = 'Unpublish selected topics'
