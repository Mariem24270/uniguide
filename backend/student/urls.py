from django.urls import path

from . import views

urlpatterns = [
    path('dashboard/', views.DashboardView.as_view()),
    path('subjects/', views.SubjectsView.as_view()),
    path('courses/<int:pk>/', views.CourseDetailView.as_view()),
    path('documents/<int:pk>/file/', views.DocumentFileView.as_view()),
    path('grades/', views.GradesView.as_view()),
    path('diagnosis/', views.DiagnosisView.as_view()),
]
