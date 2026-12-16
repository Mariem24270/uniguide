from datetime import timedelta

from django.db.models import Count, Prefetch
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from assessments.models import Assessment, Grade
from courses.models import Course, CourseDocument
from notifications.models import Notification
from teacher.stats import class_report

from .access import class_students, class_teachers, classes_for, get_class
from .models import Comment, Post

MAX_POST = 5000
MAX_COMMENT = 2000


def person(user):
    name = user.get_full_name() or user.email.split('@')[0]
    initials = ''.join(p[0] for p in [user.first_name, user.last_name] if p).upper() or name[0].upper()
    return {'id': user.id, 'name': name, 'initials': initials, 'role': user.role}


def class_link(role, subject_id):
    return f"/{'enseignant' if role == 'teacher' else 'etudiant'}/classes/{subject_id}"


def class_info(subject, role, teachers=None, students_count=None):
    teachers = teachers if teachers is not None else class_teachers(subject)
    return {
        'id': subject.id,
        'name': subject.name,
        'section': f'{subject.semester.program.name} · {subject.semester.name}',
        'program': subject.semester.program.name,
        'semester': subject.semester.name,
        'coefficient': float(subject.coefficient),
        'teachers': [person(t.user) for t in teachers],
        'students_count': students_count,
        'role': role,
    }


class ClassView(APIView):
    permission_classes = [IsAuthenticated]


class ClassListView(ClassView):
    """Classes de l'utilisateur, avec la prochaine évaluation de chacune."""

    def get(self, request):
        role, subjects = classes_for(request.user)
        subjects = list(subjects.order_by('semester__program__name', 'semester__order', 'name'))
        today = timezone.localdate()
        upcoming = {}
        for a in Assessment.objects.filter(subject__in=subjects, assessment_date__gte=today).order_by('assessment_date'):
            upcoming.setdefault(a.subject_id, {'title': a.title, 'date': a.assessment_date})
        counts = {}
        if role == 'teacher':
            from accounts.models import Student

            per_sem = dict(Student.objects.enrolled().filter(semester__in=[s.semester_id for s in subjects])
                           .values_list('semester').annotate(n=Count('id')))
            counts = {s.id: per_sem.get(s.semester_id, 0) for s in subjects}
        return Response({
            'role': role,
            'classes': [
                {**class_info(s, role, students_count=counts.get(s.id)), 'next_assessment': upcoming.get(s.id)}
                for s in subjects
            ],
        })


class ClassDetailView(ClassView):
    def get(self, request, pk):
        subject, role = get_class(request.user, pk)
        today = timezone.localdate()
        upcoming = Assessment.objects.filter(subject=subject, assessment_date__gte=today,
                                             assessment_date__lte=today + timedelta(days=30)).order_by('assessment_date')
        return Response({
            **class_info(subject, role, students_count=len(class_students(subject))),
            'upcoming': [{'id': a.id, 'title': a.title, 'date': a.assessment_date, 'kind': a.get_kind_display()}
                         for a in upcoming[:5]],
        })


def serialize_comment(c, user, is_teacher):
    return {
        'id': c.id, 'author': person(c.author), 'body': c.body, 'created_at': c.created_at,
        'can_delete': is_teacher or c.author_id == user.id,
    }


class StreamView(ClassView):
    """Flux de la classe : annonces de l'enseignant et cours publiés, avec leurs commentaires."""

    def get(self, request, pk):
        subject, role = get_class(request.user, pk)
        is_teacher = role == 'teacher'
        comments = Prefetch('comments', queryset=Comment.objects.select_related('author'))
        items = []
        for p in Post.objects.filter(subject=subject).select_related('author').prefetch_related(comments)[:50]:
            items.append({
                'type': 'post', 'id': p.id, 'author': person(p.author), 'body': p.body,
                'created_at': p.created_at, 'edited': (p.updated_at - p.created_at).total_seconds() > 5,
                'can_edit': is_teacher,
                'comments': [serialize_comment(c, request.user, is_teacher) for c in p.comments.all()],
            })
        courses = Course.objects.filter(subject=subject, is_published=True).select_related('teacher__user') \
            .annotate(documents_count=Count('documents', distinct=True)).prefetch_related(comments)
        for c in courses[:50]:
            items.append({
                'type': 'course', 'id': c.id, 'title': c.title, 'description': c.description,
                'author': person(c.teacher.user) if c.teacher else None, 'created_at': c.publication_date,
                'documents_count': c.documents_count,
                'comments': [serialize_comment(x, request.user, is_teacher) for x in c.comments.all()],
            })
        items.sort(key=lambda i: i['created_at'], reverse=True)
        return Response({'role': role, 'items': items})


def notify(users, title, message, subject_id, exclude):
    Notification.objects.bulk_create(
        Notification(user=u, kind=Notification.Kind.INFO, title=title, message=message[:300],
                     link=class_link(u.role, subject_id))
        for u in users if u.id != exclude.id
    )


class PostCreateView(ClassView):
    def post(self, request, pk):
        subject, role = get_class(request.user, pk)
        if role != 'teacher':
            return Response({'detail': 'Seul l’enseignant peut publier une annonce.'}, status=status.HTTP_403_FORBIDDEN)
        body = str(request.data.get('body', '')).strip()
        if not body:
            return Response({'body': ['Le message est vide.']}, status=status.HTTP_400_BAD_REQUEST)
        post = Post.objects.create(subject=subject, author=request.user, body=body[:MAX_POST])
        notify([s.user for s in class_students(subject)], f'Nouvelle annonce : {subject.name}', body, subject.id,
               request.user)
        return Response({'id': post.id}, status=status.HTTP_201_CREATED)


class PostDetailView(ClassView):
    def get_post(self, request, pk):
        post = get_object_or_404(Post.objects.select_related('subject'), pk=pk)
        _, role = get_class(request.user, post.subject_id)
        if role != 'teacher':
            raise PermissionError
        return post

    def patch(self, request, pk):
        try:
            post = self.get_post(request, pk)
        except PermissionError:
            return Response({'detail': 'Action réservée à l’enseignant.'}, status=status.HTTP_403_FORBIDDEN)
        body = str(request.data.get('body', '')).strip()
        if not body:
            return Response({'body': ['Le message est vide.']}, status=status.HTTP_400_BAD_REQUEST)
        post.body = body[:MAX_POST]
        post.save(update_fields=['body', 'updated_at'])
        return Response({'id': post.id})

    def delete(self, request, pk):
        try:
            post = self.get_post(request, pk)
        except PermissionError:
            return Response({'detail': 'Action réservée à l’enseignant.'}, status=status.HTTP_403_FORBIDDEN)
        post.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CommentCreateView(ClassView):
    """POST {"post": id} ou {"course": id}, plus "body". Enseignant et étudiants de la classe."""

    def post(self, request, pk):
        subject, role = get_class(request.user, pk)
        body = str(request.data.get('body', '')).strip()
        if not body:
            return Response({'body': ['Le commentaire est vide.']}, status=status.HTTP_400_BAD_REQUEST)
        target_post = target_course = None
        if request.data.get('post'):
            target_post = get_object_or_404(Post, pk=request.data['post'], subject=subject)
        elif request.data.get('course'):
            target_course = get_object_or_404(Course, pk=request.data['course'], subject=subject, is_published=True)
        else:
            return Response({'detail': 'Cible du commentaire manquante.'}, status=status.HTTP_400_BAD_REQUEST)
        comment = Comment.objects.create(post=target_post, course=target_course, author=request.user,
                                         body=body[:MAX_COMMENT])

        # Notifier l'enseignant (commentaire d'étudiant) et l'auteur de la publication.
        recipients = {t.user.id: t.user for t in class_teachers(subject)} if role == 'student' else {}
        if target_post:
            recipients[target_post.author_id] = target_post.author
        who = request.user.get_full_name() or request.user.email
        notify(recipients.values(), f'{who} a commenté dans {subject.name}', body, subject.id, request.user)
        return Response(serialize_comment(comment, request.user, role == 'teacher'), status=status.HTTP_201_CREATED)


class CommentDetailView(ClassView):
    def delete(self, request, pk):
        comment = get_object_or_404(Comment.objects.select_related('post', 'course'), pk=pk)
        subject_id = comment.post.subject_id if comment.post_id else comment.course.subject_id
        _, role = get_class(request.user, subject_id)
        if role != 'teacher' and comment.author_id != request.user.id:
            return Response({'detail': 'Vous ne pouvez supprimer que vos commentaires.'},
                            status=status.HTTP_403_FORBIDDEN)
        comment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ClassworkView(ClassView):
    """Travaux et cours : cours (par chapitre, avec PDF) et évaluations de la classe."""

    def get(self, request, pk):
        subject, role = get_class(request.user, pk)
        courses = Course.objects.filter(subject=subject).prefetch_related(
            'chapters', Prefetch('documents', CourseDocument.objects.order_by('chapter__order_number', 'id')))
        if role == 'student':
            courses = courses.filter(is_published=True)
        own = {}
        if role == 'student':
            own = {g.assessment_id: g for g in Grade.objects.filter(student=request.user.student,
                                                                    assessment__subject=subject)}
        file_url = '/teacher/documents/{}/' if role == 'teacher' else '/student/documents/{}/file/'
        assessments = Assessment.objects.filter(subject=subject).select_related('chapter') \
            .annotate(graded=Count('grades')).order_by('-assessment_date')
        return Response({
            'role': role,
            'courses': [
                {
                    'id': c.id, 'title': c.title, 'description': c.description, 'is_published': c.is_published,
                    'publication_date': c.publication_date,
                    'chapters': [{'id': ch.id, 'title': ch.title, 'order': ch.order_number, 'summary': ch.summary}
                                 for ch in c.chapters.all()],
                    'documents': [{'id': d.id, 'title': d.title, 'chapter': d.chapter_id,
                                   'file_url': file_url.format(d.id)} for d in c.documents.all()],
                }
                for c in courses.order_by('-publication_date')
            ],
            'assessments': [
                {
                    'id': a.id, 'title': a.title, 'kind': a.get_kind_display(), 'date': a.assessment_date,
                    'max_score': float(a.max_score), 'chapter': a.chapter.title if a.chapter else None,
                    'graded': a.graded if role == 'teacher' else None,
                    'my_score': float(own[a.id].score) if a.id in own else None,
                }
                for a in assessments
            ],
        })


class PeopleView(ClassView):
    def get(self, request, pk):
        subject, role = get_class(request.user, pk)
        students = class_students(subject)
        return Response({
            'teachers': [{**person(t.user), 'email': t.user.email} for t in class_teachers(subject)],
            'students': [
                {**person(s.user), **({'email': s.user.email, 'matricule': s.matricule} if role == 'teacher' else {})}
                for s in students
            ],
        })


class GradebookView(ClassView):
    """Carnet de notes : grille étudiants × évaluations (enseignant) ou ses propres notes (étudiant)."""

    def get(self, request, pk):
        subject, role = get_class(request.user, pk)
        assessments = list(Assessment.objects.filter(subject=subject).order_by('assessment_date', 'id'))
        cols = [{'id': a.id, 'title': a.title, 'date': a.assessment_date, 'max_score': float(a.max_score),
                 'kind': a.get_kind_display()} for a in assessments]
        if role == 'student':
            student = request.user.student
            grades = {g.assessment_id: float(g.score) for g in Grade.objects.filter(student=student,
                                                                                     assessment__in=assessments)}
            from student.diagnosis import diagnose

            row = next((s for s in diagnose(student)['subjects'] if s['id'] == subject.id), None)
            return Response({'role': role, 'assessments': cols, 'grades': grades,
                             'average': row['average'] if row else None, 'status': row['status'] if row else None})
        summary, rows = class_report(subject)
        grades = {}
        for g in Grade.objects.filter(assessment__in=assessments):
            grades[f'{g.student_id}:{g.assessment_id}'] = float(g.score)
        from courses.models import Chapter

        chapters = [{'id': ch.id, 'title': ch.title, 'course': ch.course.title}
                    for ch in Chapter.objects.filter(course__subject=subject).select_related('course')
                    .order_by('course__title', 'order_number')]
        return Response({'role': role, 'assessments': cols, 'students': rows, 'grades': grades, 'summary': summary,
                         'chapters': chapters})


