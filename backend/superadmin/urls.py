from django.urls import path

from . import views

urlpatterns = [
    path('overview/', views.OverviewView.as_view()),
    path('institutions/', views.InstitutionListView.as_view()),
    path('institutions/<int:pk>/', views.InstitutionDetailView.as_view()),
    path('users/', views.UserListView.as_view()),
    path('users/<int:pk>/', views.UserDetailView.as_view()),
    path('users/<int:pk>/invitation/', views.UserInvitationView.as_view()),
]
