from django.urls import path

from . import views

urlpatterns = [
    path('', views.QuizListView.as_view()),
    path('<int:pk>/', views.QuizDetailView.as_view()),
    path('<int:pk>/draft/', views.QuizDraftView.as_view()),
    path('<int:pk>/retake/', views.QuizRetakeView.as_view()),
    path('<int:pk>/submit/', views.QuizSubmitView.as_view()),
]
