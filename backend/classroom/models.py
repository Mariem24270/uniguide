from django.conf import settings
from django.db import models
from django.db.models import Q


class Post(models.Model):
    """Annonce publiée par l'enseignant dans le flux d'une classe (= une matière)."""

    subject = models.ForeignKey('academics.Subject', on_delete=models.CASCADE, related_name='posts')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='posts')
    body = models.TextField('message', max_length=5000)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'annonce'

    def __str__(self):
        return self.body[:60]


class Comment(models.Model):
    """Commentaire de classe, sous une annonce ou sous un cours publié."""

    post = models.ForeignKey(Post, on_delete=models.CASCADE, null=True, blank=True, related_name='comments')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, null=True, blank=True,
                               related_name='comments')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='class_comments')
    body = models.TextField('commentaire', max_length=2000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']
        verbose_name = 'commentaire'
        constraints = [
            models.CheckConstraint(
                condition=(Q(post__isnull=False, course__isnull=True) | Q(post__isnull=True, course__isnull=False)),
                name='comment_on_exactly_one_target',
            ),
        ]

    def __str__(self):
        return self.body[:60]
