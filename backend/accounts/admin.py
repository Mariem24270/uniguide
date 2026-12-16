from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import InstitutionManager, Invitation, Student, Teacher, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ['email', 'first_name', 'last_name', 'role', 'has_google', 'email_verified', 'is_active']
    list_filter = ['role', 'is_active', 'is_staff']
    search_fields = ['email', 'first_name', 'last_name']
    ordering = ['email']
    readonly_fields = ['google_sub', 'last_login', 'date_joined']
    fieldsets = BaseUserAdmin.fieldsets + (('UniGuide', {'fields': ('role', 'google_sub', 'email_verified')}),)

    @admin.display(boolean=True, description='Google')
    def has_google(self, obj):
        return bool(obj.google_sub)


@admin.register(Student)
class StudentAdmin(admin.ModelAdmin):
    list_display = ['__str__', 'program', 'semester', 'level', 'matricule']
    list_filter = ['level', 'program__institution']
    search_fields = ['user__email', 'user__first_name', 'user__last_name', 'matricule']


@admin.register(Teacher)
class TeacherAdmin(admin.ModelAdmin):
    list_display = ['__str__', 'institution']
    search_fields = ['user__email', 'user__last_name']


@admin.register(InstitutionManager)
class InstitutionManagerAdmin(admin.ModelAdmin):
    list_display = ['__str__', 'institution', 'job_title']
    list_filter = ['institution']


@admin.register(Invitation)
class InvitationAdmin(admin.ModelAdmin):
    list_display = ['user', 'institution', 'created_at', 'expires_at', 'accepted_at', 'revoked']
    list_filter = ['revoked', 'institution']
    readonly_fields = ['token_hash']
