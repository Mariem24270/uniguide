from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers

from django.utils import timezone

from academics.models import Institution, Program, Semester

from .emails import discard_unverified
from .enrollment import submit_request
from .models import InstitutionManager, Student, User
from .services import generate_username


def check_password_strength(password, **user_fields):
    try:
        validate_password(password, user=User(**user_fields))
    except Exception as exc:  # ValidationError de Django -> erreur DRF lisible
        raise serializers.ValidationError({'password': list(exc.messages)}) from exc


def institution_info(institution):
    return {
        'id': institution.id, 'name': institution.name, 'type': institution.type,
        'status': institution.status, 'status_label': institution.get_status_display(),
    }


def check_semester_matches_program(attrs):
    program = attrs.get('program')
    semester = attrs.get('semester')
    if program and semester and semester.program_id != program.id:
        raise serializers.ValidationError({'semester': 'Ce semestre n’appartient pas à la filière choisie.'})


class StudentSerializer(serializers.ModelSerializer):
    institution = serializers.SerializerMethodField()
    program_name = serializers.CharField(source='program.name', read_only=True, default=None)
    semester_name = serializers.CharField(source='semester.name', read_only=True, default=None)

    class Meta:
        model = Student
        fields = [
            'institution',
            'program',
            'program_name',
            'semester',
            'semester_name',
            'level',
            'matricule',
            'is_profile_complete',
            'enrollment_status',
            'enrollment_status_label',
            'enrollment_note',
            'enrollment_requested_at',
            'is_enrolled',
            'is_locked',
        ]

    is_locked = serializers.SerializerMethodField()

    def get_is_locked(self, obj):
        return obj.enrollment_status == Student.Enrollment.APPROVED

    enrollment_status_label = serializers.CharField(source='get_enrollment_status_display', read_only=True)

    def get_institution(self, obj):
        if not obj.program_id:
            return None
        institution = obj.program.institution
        return {'id': institution.id, 'name': institution.name, 'is_active': institution.is_active}


class UserSerializer(serializers.ModelSerializer):
    student = StudentSerializer(read_only=True, default=None)
    has_google = serializers.SerializerMethodField()
    has_password = serializers.BooleanField(source='has_usable_password', read_only=True)
    institution = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'role', 'has_google', 'has_password', 'student', 'institution']

    def get_has_google(self, obj):
        return bool(obj.google_sub)

    def get_institution(self, obj):
        """Établissement de rattachement d'un enseignant ou d'un administrateur."""
        for attr in ('teacher', 'institution_manager'):
            profile = getattr(obj, attr, None)
            if profile is not None:
                return institution_info(profile.institution)
        return None


class RegisterSerializer(serializers.Serializer):
    """Inscription classique d'un étudiant (e-mail + mot de passe + parcours)."""

    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    program = serializers.PrimaryKeyRelatedField(queryset=Program.objects.all())
    semester = serializers.PrimaryKeyRelatedField(queryset=Semester.objects.all())
    level = serializers.ChoiceField(choices=Student.Level.choices)

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(email=email, email_verified=True).exists():
            raise serializers.ValidationError('Un compte existe déjà avec cette adresse e-mail.')
        return email

    def validate(self, attrs):
        check_semester_matches_program(attrs)
        if not attrs['program'].institution.is_active:
            raise serializers.ValidationError({'program': 'Cet établissement n’est pas encore ouvert aux inscriptions.'})
        check_password_strength(
            attrs['password'], email=attrs['email'], first_name=attrs['first_name'], last_name=attrs['last_name'])
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        discard_unverified(validated_data['email'])
        user = User.objects.create_user(
            username=generate_username(validated_data['email']),
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name'],
            role=User.Role.STUDENT, email_verified=False,
        )
        Student.objects.create(
            user=user,
            program=validated_data['program'],
            semester=validated_data['semester'],
            level=validated_data['level'],
        )
        # La demande est transmise à l'établissement une fois l'adresse confirmée (confirm_email).
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = authenticate(
            self.context.get('request'),
            email=attrs['email'].strip().lower(),
            password=attrs['password'],
        )
        if user is None:
            raise serializers.ValidationError('Adresse e-mail ou mot de passe incorrect.')
        attrs['user'] = user
        return attrs


class PasswordChangeSerializer(serializers.Serializer):
    """Le mot de passe actuel est exigé, sauf si le compte n'en a pas encore (connexion Google)."""

    current = serializers.CharField(write_only=True, trim_whitespace=False, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = self.context['user']
        if user.has_usable_password() and not user.check_password(attrs.get('current', '')):
            raise serializers.ValidationError({'current': 'Mot de passe actuel incorrect.'})
        check_password_strength(
            attrs['password'], email=user.email, first_name=user.first_name, last_name=user.last_name)
        return attrs


class EmailSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user = self.context['user']
        check_password_strength(
            attrs['password'], email=user.email, first_name=user.first_name, last_name=user.last_name)
        return attrs


class GoogleAuthSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=2048)


class ProfileUpdateSerializer(serializers.Serializer):
    """Mise à jour du profil, notamment pour compléter un compte créé via Google."""

    first_name = serializers.CharField(max_length=150, required=False)
    last_name = serializers.CharField(max_length=150, required=False)
    program = serializers.PrimaryKeyRelatedField(queryset=Program.objects.all(), required=False)
    semester = serializers.PrimaryKeyRelatedField(queryset=Semester.objects.all(), required=False)
    level = serializers.ChoiceField(choices=Student.Level.choices, required=False)
    matricule = serializers.CharField(max_length=50, required=False, allow_blank=True)

    LOCKED_WHEN_ENROLLED = ('first_name', 'last_name', 'program', 'semester', 'level', 'matricule')

    def validate(self, attrs):
        student = getattr(self.instance, 'student', None)
        # Une fois l'inscription validée, l'identité et le parcours sont certifiés par l'établissement :
        # seule son administration peut les corriger (sinon un étudiant pourrait changer de semestre seul).
        if student and student.enrollment_status == Student.Enrollment.APPROVED:
            changed = [
                f for f in self.LOCKED_WHEN_ENROLLED
                if f in attrs and attrs[f] != getattr(self.instance if f in ('first_name', 'last_name') else student, f)
            ]
            if changed:
                raise serializers.ValidationError(
                    'Ton inscription est validée : ces informations sont gérées par ton établissement. '
                    'Contacte la scolarité pour toute correction.')
        merged = {
            'program': attrs.get('program', getattr(student, 'program', None)),
            'semester': attrs.get('semester', getattr(student, 'semester', None)),
        }
        check_semester_matches_program(merged)
        program = attrs.get('program')
        if program and program != getattr(student, 'program', None) and not program.institution.is_active:
            raise serializers.ValidationError({'program': 'Cet établissement n’est pas encore ouvert aux inscriptions.'})
        return attrs

    @transaction.atomic
    def update(self, user, validated_data):
        for field in ('first_name', 'last_name'):
            if field in validated_data:
                setattr(user, field, validated_data[field])
        user.save()

        student_fields = {k: v for k, v in validated_data.items() if k in ('program', 'semester', 'level', 'matricule')}
        if student_fields:
            if user.role != User.Role.STUDENT:
                raise serializers.ValidationError('Seuls les étudiants ont un parcours académique.')
            student, _ = Student.objects.get_or_create(user=user)
            before = (student.program_id, student.semester_id, student.level)
            for field, value in student_fields.items():
                setattr(student, field, value)
            student.save()
            # Nouveau parcours (ou premier parcours d'un compte Google) : nouvelle validation requise,
            # sinon n'importe qui pourrait changer de semestre ou d'établissement sans contrôle.
            if student.is_profile_complete and before != (student.program_id, student.semester_id, student.level):
                submit_request(student)
        return user


class InstitutionRegisterSerializer(serializers.Serializer):
    """Inscription d'un établissement et de son premier administrateur."""

    institution_name = serializers.CharField(max_length=200)
    institution_type = serializers.ChoiceField(choices=Institution.Type.choices)
    address = serializers.CharField(max_length=255, required=False, allow_blank=True)
    job_title = serializers.CharField(max_length=120, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_institution_name(self, value):
        name = ' '.join(value.split())
        if Institution.objects.filter(name__iexact=name).exists():
            raise serializers.ValidationError('Un établissement porte déjà ce nom.')
        return name

    def validate_email(self, value):
        email = value.strip().lower()
        if User.objects.filter(email=email, email_verified=True).exists():
            raise serializers.ValidationError('Un compte existe déjà avec cette adresse e-mail.')
        return email

    def validate(self, attrs):
        check_password_strength(
            attrs['password'], email=attrs['email'], first_name=attrs['first_name'], last_name=attrs['last_name'])
        return attrs

    @transaction.atomic
    def create(self, data):
        discard_unverified(data['email'])
        institution = Institution.objects.create(
            name=data['institution_name'], type=data['institution_type'], address=data.get('address', ''),
            status=Institution.Status.PENDING,  # INSTITUTIONS_AUTO_APPROVE s'applique à la confirmation
        )
        user = User.objects.create_user(
            username=generate_username(data['email']), email=data['email'], password=data['password'],
            first_name=data['first_name'], last_name=data['last_name'], role=User.Role.ADMIN,
            email_verified=False,
        )
        InstitutionManager.objects.create(user=user, institution=institution, job_title=data.get('job_title', ''))
        return user


class AcceptInvitationSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    first_name = serializers.CharField(max_length=150, required=False)
    last_name = serializers.CharField(max_length=150, required=False)

    def validate(self, attrs):
        user = self.context['invitation'].user
        check_password_strength(
            attrs['password'], email=user.email,
            first_name=attrs.get('first_name', user.first_name), last_name=attrs.get('last_name', user.last_name))
        return attrs

    @transaction.atomic
    def save(self):
        invitation = self.context['invitation']
        user = invitation.user
        user.set_password(self.validated_data['password'])
        for field in ('first_name', 'last_name'):
            if self.validated_data.get(field):
                setattr(user, field, self.validated_data[field])
        user.save()
        invitation.accepted_at = timezone.now()
        invitation.save(update_fields=['accepted_at'])
        return user

