from django.urls import path

from . import views

urlpatterns = [
    path('dashboard/', views.DashboardView.as_view()),
    path('programs/', views.ProgramOptionsView.as_view()),
    path('classes/', views.ClassCreateView.as_view()),
    path('subjects/', views.SubjectListView.as_view()),
    path('subjects/<int:pk>/', views.SubjectDetailView.as_view()),
    path('subjects/<int:pk>/students/', views.SubjectStudentsView.as_view()),
    path('subjects/<int:pk>/agenda/', views.SubjectAgendaView.as_view()),
    path('courses/', views.CourseCreateView.as_view()),
    path('courses/<int:pk>/', views.CourseDetailView.as_view()),
    path('courses/<int:pk>/chapters/', views.ChapterCreateView.as_view()),
    path('courses/<int:pk>/documents/', views.DocumentUploadView.as_view()),
    path('chapters/<int:pk>/', views.ChapterDetailView.as_view()),
    path('documents/<int:pk>/', views.DocumentDetailView.as_view()),
    path('assessments/', views.AssessmentCreateView.as_view()),
    path('assessments/<int:pk>/', views.AssessmentDetailView.as_view()),
    path('assessments/<int:pk>/grades/', views.AssessmentGradesView.as_view()),
    path('assessments/<int:pk>/history/', views.GradeHistoryView.as_view()),
]
