from django.urls import path

from . import views

urlpatterns = [
    path('overview/', views.OverviewView.as_view()),
    path('programs/', views.ProgramListView.as_view()),
    path('programs/<int:pk>/', views.ProgramDetailView.as_view()),
    path('subjects/', views.SubjectListView.as_view()),
    path('subjects/<int:pk>/', views.SubjectDetailView.as_view()),
    path('teachers/', views.TeacherListView.as_view()),
    path('teachers/<int:pk>/', views.TeacherDetailView.as_view()),
    path('teachers/<int:pk>/invitation/', views.TeacherInvitationView.as_view()),
    path('classes/', views.ClassCreateView.as_view()),
    path('assignments/', views.AssignmentListView.as_view()),
    path('assignments/<int:pk>/', views.AssignmentDetailView.as_view()),
    path('students/', views.StudentListView.as_view()),
    path('students/<int:pk>/', views.StudentDetailView.as_view()),
    path('students/<int:pk>/enrollment/', views.StudentEnrollmentView.as_view()),
]
