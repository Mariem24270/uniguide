from rest_framework import generics
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Notification
from .serializers import NotificationSerializer


class NotificationListView(APIView):
    def get(self, request):
        qs = Notification.objects.filter(user=request.user)
        if request.query_params.get('unread') == '1':
            qs = qs.filter(is_read=False)
        return Response({
            'unread': Notification.objects.filter(user=request.user, is_read=False).count(),
            'results': NotificationSerializer(qs[:50], many=True).data,
        })


class NotificationDetailView(generics.UpdateAPIView):
    """PATCH {"is_read": true} — uniquement sur ses propres notifications."""

    serializer_class = NotificationSerializer
    http_method_names = ['patch']

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)


class MarkAllReadView(APIView):
    def post(self, request):
        updated = Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({'updated': updated})
