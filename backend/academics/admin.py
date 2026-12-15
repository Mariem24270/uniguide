from django.contrib import admin

from .models import AcademicYear, Institution, Program, Semester, Subject, TeachingAssignment


class ProgramInline(admin.TabularInline):
    model = Program
    extra = 0


class SemesterInline(admin.TabularInline):
    model = Semester
    extra = 0


@admin.register(Institution)
class InstitutionAdmin(admin.ModelAdmin):
    list_display = ['name', 'type', 'status', 'created_at']
    list_filter = ['status', 'type']
    search_fields = ['name']
    inlines = [ProgramInline]
    actions = ['approve', 'suspend']

    @admin.action(description='Valider les établissements sélectionnés')
    def approve(self, request, queryset):
        updated = queryset.update(status=Institution.Status.ACTIVE)
        self.message_user(request, f'{updated} établissement(s) validé(s).')

    @admin.action(description='Suspendre les établissements sélectionnés')
    def suspend(self, request, queryset):
        updated = queryset.update(status=Institution.Status.SUSPENDED)
        self.message_user(request, f'{updated} établissement(s) suspendu(s).')


@admin.register(Program)
class ProgramAdmin(admin.ModelAdmin):
    list_display = ['name', 'institution']
    list_filter = ['institution']
    search_fields = ['name']
    inlines = [SemesterInline]


@admin.register(Semester)
class SemesterAdmin(admin.ModelAdmin):
    list_display = ['name', 'program', 'order']
    list_filter = ['program__institution']


@admin.register(AcademicYear)
class AcademicYearAdmin(admin.ModelAdmin):
    list_display = ['label', 'start_date', 'end_date', 'is_current']


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ['name', 'semester', 'coefficient']
    list_filter = ['semester__program__institution']
    search_fields = ['name']


@admin.register(TeachingAssignment)
class TeachingAssignmentAdmin(admin.ModelAdmin):
    list_display = ['teacher', 'subject', 'academic_year']
