from django.urls import path

from . import views

urlpatterns = [
    path('', views.NotificationListView.as_view()),
    path('<int:pk>/', views.NotificationDetailView.as_view()),
    path('read-all/', views.MarkAllReadView.as_view()),
]
