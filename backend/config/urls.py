from django.conf import settings
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path

urlpatterns = [
    path(settings.ADMIN_PATH, admin.site.urls),
    path('api/health/', lambda request: JsonResponse({'status': 'ok'})),
    path('api/auth/', include('accounts.urls')),
    path('api/academics/', include('academics.urls')),
    path('api/student/', include('student.urls')),
    path('api/notifications/', include('notifications.urls')),
    path('api/institution/', include('institution.urls')),
    path('api/teacher/', include('teacher.urls')),
    path('api/superadmin/', include('superadmin.urls')),
    path('api/classes/', include('classroom.urls')),
    path('api/quizzes/', include('quizzes.urls')),
    path('api/coach/', include('coach.urls')),
]
