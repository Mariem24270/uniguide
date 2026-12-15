from django.contrib import admin

from .models import Conversation, Message, StudySession


class MessageInline(admin.TabularInline):
    model = Message
    extra = 0
    readonly_fields = ['role', 'content', 'created_at']


@admin.register(Conversation)
class ConversationAdmin(admin.ModelAdmin):
    list_display = ['title', 'student', 'course', 'updated_at']
    inlines = [MessageInline]


@admin.register(StudySession)
class StudySessionAdmin(admin.ModelAdmin):
    list_display = ['date', 'student', 'subject', 'kind', 'done']
    list_filter = ['kind', 'done']
