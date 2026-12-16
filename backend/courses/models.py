import uuid

from django.core.validators import FileExtensionValidator
from django.db import models
from django.utils import timezone


class Course(models.Model):
    """Cours d'une matière, publié par un enseignant (COURSE)."""

    subject = models.ForeignKey('academics.Subject', on_delete=models.CASCADE, related_name='courses')
    teacher = models.ForeignKey(
        'accounts.Teacher', on_delete=models.SET_NULL, null=True, blank=True, related_name='courses'
    )
    title = models.CharField('titre', max_length=200)
    description = models.TextField('description', blank=True)
    is_published = models.BooleanField('publié', default=True)
    publication_date = models.DateTimeField('date de publication', default=timezone.now)

    class Meta:
        ordering = ['-publication_date']
        verbose_name = 'cours'
        verbose_name_plural = 'cours'

    def __str__(self):
        return self.title


class Chapter(models.Model):
    """Chapitre d'un cours (CHAPTER)."""

    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='chapters')
    title = models.CharField('titre', max_length=200)
    order_number = models.PositiveSmallIntegerField('ordre', default=1)
    summary = models.TextField('résumé', blank=True)

    class Meta:
        ordering = ['course', 'order_number']
        verbose_name = 'chapitre'
        constraints = [
            models.UniqueConstraint(fields=['course', 'order_number'], name='unique_chapter_order'),
        ]

    def __str__(self):
        return f'{self.order_number}. {self.title}'


def document_path(instance, filename):
    """Nom aléatoire : le nom d'origine n'apparaît jamais sur le disque (le titre est gardé en base)."""
    return f'courses/{timezone.now():%Y/%m}/{uuid.uuid4().hex}.pdf'


class CourseDocument(models.Model):
    """Fichier PDF d'un cours, éventuellement rattaché à un chapitre (COURSE_DOCUMENT)."""

    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='documents')
    chapter = models.ForeignKey(Chapter, on_delete=models.SET_NULL, null=True, blank=True, related_name='documents')
    title = models.CharField('titre', max_length=200)
    file = models.FileField(
        'fichier',
        upload_to=document_path,
        validators=[FileExtensionValidator(['pdf'])],
    )
    file_type = models.CharField('type', max_length=20, default='pdf')
    version = models.PositiveSmallIntegerField(default=1)
    uploaded_at = models.DateTimeField('ajouté le', auto_now_add=True)

    class Meta:
        ordering = ['chapter__order_number', 'title']
        verbose_name = 'document'

    def __str__(self):
        return self.title
