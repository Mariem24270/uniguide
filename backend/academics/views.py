from django.db.models import Prefetch
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny

from .models import Institution, Program, Semester
from .serializers import InstitutionSerializer


class AcademicStructureView(ListAPIView):
    """
    GET /api/academics/structure/ — établissements, filières et semestres.
    Public : nécessaire pour remplir le formulaire d'inscription.
    """

    permission_classes = [AllowAny]
    authentication_classes = []
    serializer_class = InstitutionSerializer
    pagination_class = None

    def get_queryset(self):
        programs = Program.objects.prefetch_related(Prefetch('semesters', queryset=Semester.objects.order_by('order')))
        return Institution.objects.filter(status=Institution.Status.ACTIVE).prefetch_related(
            Prefetch('programs', queryset=programs))
