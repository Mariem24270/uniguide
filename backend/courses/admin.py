from django.contrib import admin

from .models import Chapter, Course, CourseDocument


class ChapterInline(admin.TabularInline):
    model = Chapter
    extra = 0


class DocumentInline(admin.TabularInline):
    model = CourseDocument
    extra = 0


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ['title', 'subject', 'teacher', 'is_published', 'publication_date']
    list_filter = ['is_published', 'subject__semester__program__institution']
    search_fields = ['title', 'subject__name']
    inlines = [ChapterInline, DocumentInline]
