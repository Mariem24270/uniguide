from django.urls import path

from .views import AcademicStructureView

urlpatterns = [
    path('structure/', AcademicStructureView.as_view(), name='academic-structure'),
]
