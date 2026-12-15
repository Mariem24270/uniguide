from django.contrib import admin

from .models import Assessment, Grade, GradeHistory


class GradeHistoryInline(admin.TabularInline):
    model = GradeHistory
    extra = 0
    can_delete = False
    readonly_fields = ['modified_by', 'old_score', 'new_score', 'modified_at']

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Assessment)
class AssessmentAdmin(admin.ModelAdmin):
    list_display = ['title', 'subject', 'kind', 'max_score', 'weight', 'assessment_date']
    list_filter = ['kind', 'subject__semester__program__institution']
    search_fields = ['title', 'subject__name']


@admin.register(Grade)
class GradeAdmin(admin.ModelAdmin):
    """Toute saisie depuis l'admin passe par record_grade pour rester traçable."""

    list_display = ['student', 'assessment', 'score', 'updated_at']
    search_fields = ['student__user__email', 'assessment__title']
    inlines = [GradeHistoryInline]

    def save_model(self, request, obj, form, change):
        from .services import record_grade

        saved = record_grade(
            assessment=obj.assessment, student=obj.student, score=obj.score,
            modified_by=request.user, comment=obj.comment,
        )
        obj.pk = saved.pk
