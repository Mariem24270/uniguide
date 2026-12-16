from decimal import Decimal

from django.core.validators import FileExtensionValidator
from pypdf import PdfReader
from rest_framework import serializers

from assessments.models import Assessment
from courses.models import Chapter, Course, CourseDocument

MAX_PDF_SIZE = 10 * 1024 * 1024
MAX_PDF_PAGES = 1000


class ChapterSerializer(serializers.ModelSerializer):
    class Meta:
        model = Chapter
        fields = ['id', 'title', 'order_number', 'summary']
        read_only_fields = ['order_number']


class DocumentSerializer(serializers.ModelSerializer):
    file = serializers.FileField(write_only=True, validators=[FileExtensionValidator(['pdf'])])
    size = serializers.SerializerMethodField()

    class Meta:
        model = CourseDocument
        fields = ['id', 'title', 'chapter', 'file', 'file_type', 'version', 'uploaded_at', 'size']
        read_only_fields = ['file_type', 'version', 'uploaded_at']

    def get_size(self, doc):
        try:
            return doc.file.size
        except (OSError, ValueError):
            return None

    def validate_file(self, file):
        if file.size > MAX_PDF_SIZE:
            raise serializers.ValidationError('Le fichier dépasse 10 Mo.')
        head = file.read(5)
        file.seek(0)
        if head != b'%PDF-':
            raise serializers.ValidationError('Ce fichier n’est pas un PDF valide.')
        # L'en-tête ne suffit pas : le document doit réellement s'ouvrir.
        try:
            reader = PdfReader(file)
            pages = None if reader.is_encrypted and not reader.decrypt('') else len(reader.pages)
        except Exception as exc:  # pypdf lève des erreurs très variées sur un fichier malformé
            raise serializers.ValidationError('Ce PDF est illisible ou endommagé.') from exc
        finally:
            file.seek(0)
        if pages is None:
            raise serializers.ValidationError('Ce PDF est protégé par un mot de passe.')
        if not 0 < pages <= MAX_PDF_PAGES:
            raise serializers.ValidationError(f'Le PDF doit contenir entre 1 et {MAX_PDF_PAGES} pages.')
        return file

    def validate_chapter(self, chapter):
        if chapter and chapter.course_id != self.context['course'].id:
            raise serializers.ValidationError('Chapitre inconnu.')
        return chapter


class CourseSerializer(serializers.ModelSerializer):
    chapters = ChapterSerializer(many=True, read_only=True)
    documents = DocumentSerializer(many=True, read_only=True)
    subject_name = serializers.CharField(source='subject.name', read_only=True)

    class Meta:
        model = Course
        fields = ['id', 'subject', 'subject_name', 'title', 'description', 'is_published', 'publication_date',
                  'chapters', 'documents']
        read_only_fields = ['publication_date']

    def validate_subject(self, subject):
        if not self.context['subjects'].filter(pk=subject.pk).exists():
            raise serializers.ValidationError('Cette matière ne t’est pas attribuée.')
        return subject


class AssessmentSerializer(serializers.ModelSerializer):
    max_score = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=1, max_value=100,
                                         coerce_to_string=False, required=False)
    weight = serializers.DecimalField(max_digits=4, decimal_places=2, min_value=Decimal('0.1'), max_value=10,
                                      coerce_to_string=False, required=False)
    kind_label = serializers.CharField(source='get_kind_display', read_only=True)
    chapter_title = serializers.CharField(source='chapter.title', read_only=True, default=None)
    graded_count = serializers.IntegerField(read_only=True, default=0)
    students_count = serializers.SerializerMethodField()

    class Meta:
        model = Assessment
        fields = ['id', 'subject', 'chapter', 'chapter_title', 'title', 'kind', 'kind_label', 'max_score', 'weight',
                  'assessment_date', 'graded_count', 'students_count']

    def get_students_count(self, a):
        return self.context.get('students_count', {}).get(a.subject_id)

    def validate_subject(self, subject):
        if not self.context['subjects'].filter(pk=subject.pk).exists():
            raise serializers.ValidationError('Cette matière ne t’est pas attribuée.')
        if self.instance and subject.pk != self.instance.subject_id:
            raise serializers.ValidationError('La matière d’une évaluation ne peut pas changer.')
        return subject

    def validate(self, attrs):
        subject = attrs.get('subject', getattr(self.instance, 'subject', None))
        chapter = attrs.get('chapter')
        if chapter and chapter.course.subject_id != subject.id:
            raise serializers.ValidationError({'chapter': 'Ce chapitre n’appartient pas à cette matière.'})
        if self.instance and 'max_score' in attrs:
            top = self.instance.grades.order_by('-score').values_list('score', flat=True).first()
            if top is not None and attrs['max_score'] < top:
                raise serializers.ValidationError(
                    {'max_score': f'Une note de {top:g} a déjà été saisie : le barème ne peut pas être inférieur.'})
        return attrs


class GradeEntrySerializer(serializers.Serializer):
    student = serializers.IntegerField()
    score = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=0, allow_null=True)
    comment = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')


class GradeBatchSerializer(serializers.Serializer):
    grades = GradeEntrySerializer(many=True)
