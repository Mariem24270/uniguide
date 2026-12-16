from django.urls import path

from . import views

urlpatterns = [
    path('', views.QuizListView.as_view()),
    path('<int:pk>/', views.QuizDetailView.as_view()),
    path('<int:pk>/submit/', views.QuizSubmitView.as_view()),
    path('bank/', views.BankListView.as_view()),
    path('bank/<int:pk>/', views.BankDetailView.as_view()),
]
