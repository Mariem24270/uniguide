from django.urls import path

from . import views

urlpatterns = [
    path('', views.ClassListView.as_view()),
    path('<int:pk>/', views.ClassDetailView.as_view()),
    path('<int:pk>/stream/', views.StreamView.as_view()),
    path('<int:pk>/posts/', views.PostCreateView.as_view()),
    path('<int:pk>/comments/', views.CommentCreateView.as_view()),
    path('<int:pk>/classwork/', views.ClassworkView.as_view()),
    path('<int:pk>/people/', views.PeopleView.as_view()),
    path('<int:pk>/gradebook/', views.GradebookView.as_view()),
    path('posts/<int:pk>/', views.PostDetailView.as_view()),
    path('comments/<int:pk>/', views.CommentDetailView.as_view()),
]
