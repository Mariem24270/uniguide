from django.urls import path

from . import views

urlpatterns = [
    path('conversations/', views.ConversationListView.as_view()),
    path('conversations/<int:pk>/', views.ConversationDetailView.as_view()),
    path('conversations/<int:pk>/messages/', views.MessageCreateView.as_view()),
    path('planning/', views.PlanningView.as_view()),
    path('sessions/<int:pk>/', views.SessionView.as_view()),
    path('progress/', views.ProgressView.as_view()),
]
