from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from academics.models import AcademicYear, Program, Semester, Subject, TeachingAssignment
from accounts.emails import discard_unverified
from accounts.models import Invitation, Student, Teacher, User, invitation_url
from accounts.services import generate_username


class SubjectSerializer(serializers.ModelSerializer):
    coefficient = serializers.DecimalField(max_digits=4, decimal_places=1, min_value=Decimal('0.5'), max_value=20,
                                           coerce_to_string=False)
    teachers = serializers.SerializerMethodField()
    courses_count = serializers.IntegerField(read_only=True, default=0)
    semester_name = serializers.CharField(source='semester.name', read_only=True)
    program = serializers.IntegerField(source='semester.program_id', read_only=True)
    program_name = serializers.CharField(source='semester.program.name', read_only=True)

    class Meta:
        model = Subject
        fields = ['id', 'semester', 'semester_name', 'program', 'program_name', 'name', 'coefficient', 'teachers',
                  'courses_count']

    def get_teachers(self, subject):
        year_id = self.context.get('year_id')
        return [
            {'assignment': a.id, 'id': a.teacher_id, 'name': a.teacher.user.get_full_name() or a.teacher.user.email}
            for a in subject.assignments.all() if a.academic_year_id == year_id
        ]

    def validate_semester(self, semester):
        if semester.program.institution_id != self.context['institution'].id:
            raise serializers.ValidationError('Semestre inconnu.')
        return semester

    def validate(self, attrs):
        semester = attrs.get('semester', getattr(self.instance, 'semester', None))
        name = attrs.get('name', getattr(self.instance, 'name', None))
        clash = Subject.objects.filter(semester=semester, name__iexact=name)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError({'name': 'Cette matière existe déjà dans ce semestre.'})
        return attrs


class SemesterSerializer(serializers.ModelSerializer):
    class Meta:
        model = Semester
        fields = ['id', 'name', 'order']


class ProgramSerializer(serializers.ModelSerializer):
    semesters = SemesterSerializer(many=True, read_only=True)
    semesters_count = serializers.IntegerField(write_only=True, required=False, min_value=1, max_value=12, default=6)
    students_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Program
        fields = ['id', 'name', 'semesters', 'semesters_count', 'students_count']

    def validate_name(self, value):
        name = ' '.join(value.split())
        clash = Program.objects.filter(institution=self.context['institution'], name__iexact=name)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError('Cette filière existe déjà.')
        return name

    @transaction.atomic
    def create(self, data):
        count = data.pop('semesters_count', 6)
        program = Program.objects.create(institution=self.context['institution'], **data)
        Semester.objects.bulk_create(
            Semester(program=program, name=f'S{i}', order=i) for i in range(1, count + 1))
        return program

    def update(self, instance, data):
        data.pop('semesters_count', None)
        return super().update(instance, data)


def teacher_status(teacher):
    user = teacher.user
    if not user.is_active:
        return 'disabled'
    if user.has_usable_password() or user.google_sub:
        return 'active'
    last = teacher.user.invitations.first()
    return 'invited' if last and last.is_pending else 'expired'


class TeacherSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(source='user.first_name', max_length=150)
    last_name = serializers.CharField(source='user.last_name', max_length=150)
    email = serializers.EmailField(source='user.email', read_only=True)
    status = serializers.SerializerMethodField()
    subjects = serializers.SerializerMethodField()

    class Meta:
        model = Teacher
        fields = ['id', 'first_name', 'last_name', 'email', 'status', 'subjects']

    def get_status(self, teacher):
        return teacher_status(teacher)

    def get_subjects(self, teacher):
        year_id = self.context.get('year_id')
        return [
            {
                'assignment': a.id, 'id': a.subject_id, 'name': a.subject.name,
                'semester': a.subject.semester.name, 'program': a.subject.semester.program.name,
            }
            for a in teacher.assignments.all() if a.academic_year_id == year_id
        ]


class TeacherInviteSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    subjects = serializers.PrimaryKeyRelatedField(queryset=Subject.objects.all(), many=True, required=False)

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(email=email, email_verified=True).exists():
            raise serializers.ValidationError('Un compte existe déjà avec cette adresse e-mail.')
        return email

    def validate_subjects(self, subjects):
        institution = self.context['institution']
        if any(s.semester.program.institution_id != institution.id for s in subjects):
            raise serializers.ValidationError('Matière inconnue.')
        return subjects

    @transaction.atomic
    def create(self, data):
        institution = self.context['institution']
        discard_unverified(data['email'])
        user = User.objects.create_user(
            username=generate_username(data['email']), email=data['email'], password=None,
            first_name=data['first_name'], last_name=data['last_name'], role=User.Role.TEACHER,
        )
        teacher = Teacher.objects.create(user=user, institution=institution)
        year = AcademicYear.current()
        for subject in data.get('subjects', []):
            TeachingAssignment.objects.create(teacher=teacher, subject=subject, academic_year=year)
        _, raw = Invitation.issue(user, institution, self.context['request'].user)
        teacher.invite_url = invitation_url(raw)
        return teacher


class AssignmentSerializer(serializers.Serializer):
    teacher = serializers.PrimaryKeyRelatedField(queryset=Teacher.objects.all())
    subject = serializers.PrimaryKeyRelatedField(queryset=Subject.objects.all())

    def validate(self, attrs):
        institution = self.context['institution']
        if attrs['teacher'].institution_id != institution.id:
            raise serializers.ValidationError({'teacher': 'Enseignant inconnu.'})
        if attrs['subject'].semester.program.institution_id != institution.id:
            raise serializers.ValidationError({'subject': 'Matière inconnue.'})
        return attrs


class StudentRowSerializer(serializers.ModelSerializer):
    first_name = serializers.CharField(source='user.first_name')
    last_name = serializers.CharField(source='user.last_name')
    email = serializers.EmailField(source='user.email')
    program_name = serializers.CharField(source='program.name', default=None)
    semester_name = serializers.CharField(source='semester.name', default=None)
    joined = serializers.DateTimeField(source='user.date_joined')
    level_label = serializers.CharField(source='get_level_display', read_only=True)
    status = serializers.CharField(source='enrollment_status', read_only=True)
    status_label = serializers.CharField(source='get_enrollment_status_display', read_only=True)
    requested_at = serializers.DateTimeField(source='enrollment_requested_at', read_only=True)
    reviewed_at = serializers.DateTimeField(source='enrollment_reviewed_at', read_only=True)
    note = serializers.CharField(source='enrollment_note', read_only=True)

    class Meta:
        model = Student
        fields = ['id', 'first_name', 'last_name', 'email', 'program', 'program_name', 'semester',
                  'semester_name', 'level', 'level_label', 'matricule', 'joined', 'status', 'status_label',
                  'requested_at', 'reviewed_at', 'note']


class StudentEditSerializer(serializers.Serializer):
    """Correction, par l'établissement, de l'identité ou du parcours d'un étudiant (passage en S2, etc.)."""

    first_name = serializers.CharField(max_length=150, required=False)
    last_name = serializers.CharField(max_length=150, required=False)
    program = serializers.PrimaryKeyRelatedField(queryset=Program.objects.all(), required=False)
    semester = serializers.PrimaryKeyRelatedField(queryset=Semester.objects.all(), required=False)
    level = serializers.ChoiceField(choices=Student.Level.choices, required=False)
    matricule = serializers.CharField(max_length=50, required=False, allow_blank=True)

    def validate(self, attrs):
        student, institution = self.context['student'], self.context['institution']
        program = attrs.get('program', student.program)
        semester = attrs.get('semester', student.semester)
        if program is None or program.institution_id != institution.id:
            raise serializers.ValidationError({'program': 'Filière inconnue.'})
        if semester is None or semester.program_id != program.id:
            raise serializers.ValidationError({'semester': 'Ce semestre n’appartient pas à la filière choisie.'})
        return attrs

    def save(self):
        student = self.context['student']
        for field in ('first_name', 'last_name'):
            if field in self.validated_data:
                setattr(student.user, field, self.validated_data[field].strip())
        student.user.save(update_fields=['first_name', 'last_name'])
        for field in ('program', 'semester', 'level', 'matricule'):
            if field in self.validated_data:
                setattr(student, field, self.validated_data[field])
        student.save()
        return student


class EnrollmentDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=['approve', 'reject'])
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default='')
    matricule = serializers.CharField(max_length=50, required=False, allow_blank=True)


class ClassCreateSerializer(serializers.Serializer):
    """
    Création d'une classe en une étape, puis affectation à l'enseignant pour l'année en cours.
    - `subject` : matière existante → son semestre et sa filière en découlent (pas de choix séparé) ;
    - sinon : filière (existante ou nouvelle) → semestre → nouvelle matière.
    Contexte `self_service=True` (l'enseignant pour lui-même) : une matière existante n'est
    acceptée que si aucun autre enseignant ne l'a cette année.
    """
    teacher = serializers.PrimaryKeyRelatedField(queryset=Teacher.objects.all())
    subject = serializers.PrimaryKeyRelatedField(queryset=Subject.objects.all(), required=False, allow_null=True)
    program = serializers.PrimaryKeyRelatedField(queryset=Program.objects.all(), required=False, allow_null=True)
    program_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    semesters_count = serializers.IntegerField(min_value=1, max_value=12, required=False, default=6)
    semester_order = serializers.IntegerField(min_value=1, max_value=12, required=False)
    name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    coefficient = serializers.DecimalField(max_digits=4, decimal_places=1, min_value=Decimal('0.5'), max_value=20,
                                           required=False, default=Decimal('1'))

    def validate(self, attrs):
        institution = self.context['institution']
        if attrs['teacher'].institution_id != institution.id:
            raise serializers.ValidationError({'teacher': 'Enseignant inconnu.'})

        subject = attrs.get('subject')
        if subject is not None:
            if subject.semester.program.institution_id != institution.id:
                raise serializers.ValidationError({'subject': 'Matière inconnue.'})
            if attrs.get('program') and attrs['program'].id != subject.semester.program_id:
                raise serializers.ValidationError({'subject': 'Cette matière n’appartient pas à la filière choisie.'})
            others = TeachingAssignment.objects.filter(subject=subject, academic_year=AcademicYear.current()) \
                .exclude(teacher=attrs['teacher'])
            if self.context.get('self_service') and others.exists():
                raise serializers.ValidationError(
                    {'subject': 'Cette matière a déjà un enseignant : demandez à l’administrateur de vous l’attribuer.'})
            return attrs

        name = ' '.join(attrs.get('name', '').split())
        if not name:
            raise serializers.ValidationError({'name': 'Choisissez une matière ou saisissez le nom d’une nouvelle.'})
        attrs['name'] = name
        if not attrs.get('semester_order'):
            raise serializers.ValidationError({'semester_order': 'Choisissez le semestre de la nouvelle matière.'})
        program = attrs.get('program')
        new_name = ' '.join(attrs.get('program_name', '').split())
        if program is None and not new_name:
            raise serializers.ValidationError({'program': 'Choisissez une filière ou saisissez le nom d’une nouvelle.'})
        if program is not None:
            if program.institution_id != institution.id:
                raise serializers.ValidationError({'program': 'Filière inconnue.'})
            semester = program.semesters.filter(order=attrs['semester_order']).first()
            if semester is None:
                raise serializers.ValidationError({'semester_order': 'Ce semestre n’existe pas dans cette filière.'})
            if Subject.objects.filter(semester=semester, name__iexact=name).exists():
                raise serializers.ValidationError(
                    {'name': 'Cette matière existe déjà dans ce semestre : sélectionnez-la dans la liste.'})
            attrs['semester'] = semester
        else:
            if Program.objects.filter(institution=institution, name__iexact=new_name).exists():
                raise serializers.ValidationError({'program_name': 'Cette filière existe déjà : sélectionnez-la.'})
            if attrs['semester_order'] > attrs['semesters_count']:
                raise serializers.ValidationError({'semester_order': 'Semestre hors de la filière.'})
            attrs['program_name'] = new_name
        return attrs

    @transaction.atomic
    def create(self, data):
        subject = data.get('subject')
        if subject is None:
            semester = data.get('semester')
            if semester is None:
                program = Program.objects.create(institution=self.context['institution'], name=data['program_name'])
                Semester.objects.bulk_create(
                    Semester(program=program, name=f'S{i}', order=i) for i in range(1, data['semesters_count'] + 1))
                semester = program.semesters.get(order=data['semester_order'])
            subject = Subject.objects.create(semester=semester, name=data['name'], coefficient=data['coefficient'])
        TeachingAssignment.objects.get_or_create(teacher=data['teacher'], subject=subject,
                                                 academic_year=AcademicYear.current())
        return subject
