from rest_framework import serializers

from academics.models import Subject
from assessments.models import Grade, GradeHistory
from courses.models import Chapter, Course, CourseDocument


class TeacherNameField(serializers.Field):
    def __init__(self, **kwargs):
        kwargs['read_only'] = True
        super().__init__(**kwargs)

    def to_representation(self, teacher):
        if teacher is None:
            return None
        return teacher.user.get_full_name() or None


class CourseSummarySerializer(serializers.ModelSerializer):
    teacher = TeacherNameField()
    subject = serializers.SerializerMethodField()
    chapters_count = serializers.IntegerField(read_only=True)
    documents_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Course
        fields = ['id', 'title', 'description', 'publication_date', 'teacher', 'subject',
                  'chapters_count', 'documents_count']

    def get_subject(self, course):
        return {'id': course.subject_id, 'name': course.subject.name}


class SubjectWithCoursesSerializer(serializers.ModelSerializer):
    coefficient = serializers.FloatField()
    courses = serializers.SerializerMethodField()

    class Meta:
        model = Subject
        fields = ['id', 'name', 'coefficient', 'courses']

    def get_courses(self, subject):
        courses = self.context['courses_by_subject'].get(subject.id, [])
        return CourseSummarySerializer(courses, many=True).data


class DocumentSerializer(serializers.ModelSerializer):
    size = serializers.SerializerMethodField()

    class Meta:
        model = CourseDocument
        fields = ['id', 'title', 'file_type', 'version', 'uploaded_at', 'chapter', 'size']

    def get_size(self, doc):
        try:
            return doc.file.size
        except (OSError, ValueError):
            return None


class ChapterSerializer(serializers.ModelSerializer):
    class Meta:
        model = Chapter
        fields = ['id', 'title', 'order_number', 'summary']


class CourseDetailSerializer(CourseSummarySerializer):
    chapters = ChapterSerializer(many=True, read_only=True)
    documents = DocumentSerializer(many=True, read_only=True)

    class Meta(CourseSummarySerializer.Meta):
        fields = CourseSummarySerializer.Meta.fields + ['chapters', 'documents']


class GradeHistorySerializer(serializers.ModelSerializer):
    old_score = serializers.FloatField()
    new_score = serializers.FloatField()

    class Meta:
        model = GradeHistory
        fields = ['old_score', 'new_score', 'modified_at']


class GradeSerializer(serializers.ModelSerializer):
    score = serializers.FloatField()
    max_score = serializers.FloatField(source='assessment.max_score')
    on_20 = serializers.SerializerMethodField()
    assessment = serializers.SerializerMethodField()
    subject = serializers.SerializerMethodField()
    history = serializers.SerializerMethodField()

    class Meta:
        model = Grade
        fields = ['id', 'score', 'max_score', 'on_20', 'comment', 'updated_at',
                  'assessment', 'subject', 'history']

    def get_on_20(self, grade):
        return round(float(grade.score) / float(grade.assessment.max_score) * 20, 2)

    def get_assessment(self, grade):
        a = grade.assessment
        return {
            'id': a.id, 'title': a.title, 'kind': a.kind, 'kind_label': a.get_kind_display(),
            'date': a.assessment_date, 'weight': float(a.weight),
            'chapter': a.chapter.title if a.chapter else None,
        }

    def get_subject(self, grade):
        s = grade.assessment.subject
        return {'id': s.id, 'name': s.name, 'coefficient': float(s.coefficient)}

    def get_history(self, grade):
        # La première entrée correspond à la saisie initiale : seules les modifications intéressent l'étudiant.
        changes = [h for h in grade.history.all() if h.old_score is not None]
        return GradeHistorySerializer(changes, many=True).data
