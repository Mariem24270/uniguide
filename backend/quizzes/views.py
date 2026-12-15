"""
QCM d'entraînement : un étudiant (inscription validée) sur les cours de son semestre,
un enseignant sur ses propres cours. Chacun ne voit que ses QCM.
"""

from datetime import timedelta

from django.conf import settings
from django.db.models import Count, Prefetch, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.permissions import BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import User
from courses.models import Chapter, Course, CourseDocument

from .generator import GenerationError, generate, is_configured, pick_documents
from .models import Quiz


def allowed_courses(user):
    """Cours sur lesquels l'utilisateur peut s'entraîner (None = aucun accès)."""
    if user.role == User.Role.STUDENT:
        student = getattr(user, 'student', None)
        if student and student.is_enrolled:
            return Course.objects.filter(subject__semester_id=student.semester_id, is_published=True)
    if user.role == User.Role.TEACHER:
        teacher = getattr(user, 'teacher', None)
        if teacher and teacher.institution.is_active:
            from teacher.permissions import assigned_subjects
            return Course.objects.filter(subject__in=assigned_subjects(teacher))
    return None


class CanPractice(BasePermission):
    message = 'Les QCM sont disponibles une fois ton inscription validée par ton établissement.'

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and allowed_courses(request.user) is not None)


class GenerateSerializer(serializers.Serializer):
    course = serializers.IntegerField()
    chapter = serializers.IntegerField(required=False, allow_null=True)
    difficulty = serializers.ChoiceField(choices=Quiz.Difficulty.choices, default=Quiz.Difficulty.MEDIUM)
    count = serializers.ChoiceField(choices=[5, 10, 15], default=10)


class SubmitSerializer(serializers.Serializer):
    answers = serializers.ListField(child=serializers.IntegerField(min_value=-1, max_value=3, allow_null=True))


def quiz_summary(quiz):
    return {
        'id': quiz.id,
        'title': quiz.title,
        'course': {'id': quiz.course_id, 'title': quiz.course.title, 'subject': quiz.course.subject.name},
        'chapter': {'id': quiz.chapter_id, 'title': quiz.chapter.title} if quiz.chapter_id else None,
        'difficulty': quiz.difficulty,
        'difficulty_label': quiz.get_difficulty_display(),
        'total': quiz.total,
        'score': quiz.score,
        'created_at': quiz.created_at,
        'submitted_at': quiz.submitted_at,
    }


def quiz_detail(quiz):
    """Les bonnes réponses et explications ne partent qu'une fois le QCM soumis."""
    done = quiz.submitted_at is not None
    questions = []
    for i, q in enumerate(quiz.questions):
        item = {'question': q['question'], 'choices': q['choices'], 'notion': q.get('notion', '')}
        if done:
            given = quiz.answers[i] if i < len(quiz.answers or []) else None
            item.update(answer=q['answer'], explanation=q['explanation'], given=given,
                        correct=given == q['answer'])
        questions.append(item)
    return {**quiz_summary(quiz), 'questions': questions, 'sources': quiz.sources, 'model': quiz.model}


def generations_today(user):
    return Quiz.objects.filter(owner=user, created_at__gte=timezone.now() - timedelta(days=1)).count()


class QuizListView(APIView):
    permission_classes = [IsAuthenticated, CanPractice]

    def get(self, request):
        courses = (
            allowed_courses(request.user)
            .select_related('subject')
            .prefetch_related(Prefetch('chapters', Chapter.objects.annotate(docs=Count('documents'))))
            .annotate(docs=Count('documents', distinct=True), loose=Count(
                'documents', filter=Q(documents__chapter__isnull=True), distinct=True))
            .order_by('subject__name', 'title')
        )
        quizzes = Quiz.objects.filter(owner=request.user).select_related('course__subject', 'chapter')[:50]
        done = [q for q in quizzes if q.score is not None and q.total]
        return Response({
            'available': is_configured(),
            'remaining_today': max(settings.QUIZ_DAILY_LIMIT - generations_today(request.user), 0),
            'daily_limit': settings.QUIZ_DAILY_LIMIT,
            'courses': [
                {
                    'id': c.id, 'title': c.title, 'subject': c.subject.name, 'documents': c.docs,
                    'chapters': [{'id': ch.id, 'title': ch.title, 'order': ch.order_number, 'documents': ch.docs}
                                 for ch in c.chapters.all()],
                }
                for c in courses
            ],
            'quizzes': [quiz_summary(q) for q in quizzes],
            'stats': {
                'completed': len(done),
                'average': round(sum(q.score / q.total for q in done) / len(done) * 100) if done else None,
            },
        })

    def post(self, request):
        data = GenerateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        data = data.validated_data
        course = get_object_or_404(allowed_courses(request.user).select_related('subject'), pk=data['course'])
        chapter = None
        documents = CourseDocument.objects.filter(course=course).order_by('chapter__order_number', 'id')
        if data.get('chapter'):
            chapter = get_object_or_404(Chapter, pk=data['chapter'], course=course)
            documents = documents.filter(chapter=chapter)
        documents = [d for d in documents if d.file.name.lower().endswith('.pdf')]
        if not documents:
            where = 'ce chapitre' if chapter else 'ce cours'
            return Response({'detail': f'Aucun document PDF dans {where} : impossible de générer un QCM fidèle.'},
                            status=status.HTTP_400_BAD_REQUEST)
        if generations_today(request.user) >= settings.QUIZ_DAILY_LIMIT:
            return Response({'detail': f'Limite de {settings.QUIZ_DAILY_LIMIT} QCM par jour atteinte. Reviens demain !'},
                            status=status.HTTP_429_TOO_MANY_REQUESTS)

        kept, skipped = pick_documents(documents)
        if not kept:
            return Response({'detail': 'Les documents sont trop volumineux : choisis un chapitre précis.'},
                            status=status.HTTP_400_BAD_REQUEST)
        try:
            result = generate(course=course, chapter=chapter, documents=kept,
                              difficulty=data['difficulty'], count=data['count'])
        except GenerationError as exc:
            return Response({'detail': str(exc)}, status=exc.status)

        quiz = Quiz.objects.create(
            owner=request.user, course=course, chapter=chapter, difficulty=data['difficulty'],
            title=result['title'], questions=result['questions'], model=result['model'],
            sources=[{'id': d.id, 'title': d.title} for d in kept],
        )
        payload = quiz_detail(quiz)
        payload['skipped_documents'] = [d.title for d in skipped]
        return Response(payload, status=status.HTTP_201_CREATED)


class QuizDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_quiz(self, request, pk):
        return get_object_or_404(Quiz.objects.select_related('course__subject', 'chapter'), pk=pk, owner=request.user)

    def get(self, request, pk):
        return Response(quiz_detail(self.get_quiz(request, pk)))

    def delete(self, request, pk):
        self.get_quiz(request, pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class QuizSubmitView(QuizDetailView):
    def post(self, request, pk):
        quiz = self.get_quiz(request, pk)
        if quiz.submitted_at:
            return Response({'detail': 'Ce QCM a déjà été corrigé.'}, status=status.HTTP_409_CONFLICT)
        data = SubmitSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        answers = list(data.validated_data['answers'])[:quiz.total]
        answers += [None] * (quiz.total - len(answers))
        answers = [None if a in (None, -1) else a for a in answers]
        quiz.answers = answers
        quiz.score = sum(a == q['answer'] for a, q in zip(answers, quiz.questions))
        quiz.submitted_at = timezone.now()
        quiz.save(update_fields=['answers', 'score', 'submitted_at'])
        return Response(quiz_detail(quiz))
