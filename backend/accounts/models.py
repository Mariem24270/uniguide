import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.contrib.auth.models import UserManager as BaseUserManager
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    def create_superuser(self, username, email=None, password=None, **extra_fields):
        # Un super-utilisateur est le super-administrateur de la plateforme UniGuide.
        extra_fields.setdefault('role', User.Role.SUPERADMIN)
        return super().create_superuser(username, email, password, **extra_fields)


class User(AbstractUser):
    """
    Compte utilisateur (USER). La connexion se fait avec l'adresse e-mail.
    `google_sub` stocke l'identifiant Google stable du compte lié, s'il existe.
    """

    class Role(models.TextChoices):
        STUDENT = 'student', 'Étudiant'
        TEACHER = 'teacher', 'Enseignant'
        ADMIN = 'admin', 'Administrateur d’établissement'
        SUPERADMIN = 'superadmin', 'Super-administrateur de la plateforme'

    email = models.EmailField('adresse e-mail', unique=True)
    role = models.CharField('rôle', max_length=20, choices=Role.choices, default=Role.STUDENT)
    google_sub = models.CharField(
        'identifiant Google', max_length=255, unique=True, null=True, blank=True, editable=False
    )

    # Faux seulement après une inscription libre, jusqu'au clic sur le lien reçu par e-mail. Les comptes créés
    # par Google, par invitation ou en ligne de commande n'ont pas cette étape.
    email_verified = models.BooleanField('adresse e-mail confirmée', default=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    objects = UserManager()

    @property
    def is_platform_admin(self):
        return self.is_active and self.is_superuser

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)


class StudentQuerySet(models.QuerySet):
    def enrolled(self):
        """Étudiants dont l'inscription a été validée par l'établissement (et dont le compte est actif)."""
        return self.filter(enrollment_status=Student.Enrollment.APPROVED, user__is_active=True)


class Student(models.Model):
    """
    Profil étudiant (STUDENT), rattaché à une filière et un semestre.
    Une inscription est une *demande* : l'étudiant n'accède aux classes, cours et notes de
    l'établissement qu'une fois validé par un administrateur de cet établissement.
    """

    class Enrollment(models.TextChoices):
        PENDING = 'pending', 'En attente de validation'
        APPROVED = 'approved', 'Validée'
        REJECTED = 'rejected', 'Refusée'

    class Level(models.TextChoices):
        L1 = 'L1', 'Licence 1'
        L2 = 'L2', 'Licence 2'
        L3 = 'L3', 'Licence 3'
        M1 = 'M1', 'Master 1'
        M2 = 'M2', 'Master 2'

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='student')
    program = models.ForeignKey(
        'academics.Program', on_delete=models.PROTECT, null=True, blank=True, related_name='students'
    )
    semester = models.ForeignKey(
        'academics.Semester', on_delete=models.PROTECT, null=True, blank=True, related_name='students'
    )
    level = models.CharField('niveau', max_length=2, choices=Level.choices, blank=True)
    matricule = models.CharField(max_length=50, blank=True)
    enrollment_status = models.CharField(
        'inscription', max_length=10, choices=Enrollment.choices, default=Enrollment.PENDING)
    enrollment_requested_at = models.DateTimeField('demandée le', null=True, blank=True)
    enrollment_reviewed_at = models.DateTimeField('traitée le', null=True, blank=True)
    enrollment_reviewed_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True, related_name='+', verbose_name='traitée par')
    enrollment_note = models.CharField('motif', max_length=300, blank=True)

    objects = StudentQuerySet.as_manager()

    class Meta:
        verbose_name = 'étudiant'

    def __str__(self):
        return self.user.get_full_name() or self.user.email

    @property
    def is_profile_complete(self):
        """Un compte créé via Google doit encore renseigner son parcours académique."""
        return bool(self.program_id and self.semester_id and self.level)

    @property
    def is_enrolled(self):
        """Accès à l'espace de l'établissement : parcours complet, inscription validée, établissement actif."""
        return (
            self.is_profile_complete
            and self.enrollment_status == self.Enrollment.APPROVED
            and self.program.institution.is_active
        )

    def request_enrollment(self):
        """(Re)place l'inscription en attente : à chaque nouveau parcours, l'établissement doit valider."""
        self.enrollment_status = self.Enrollment.PENDING
        self.enrollment_requested_at = timezone.now()
        self.enrollment_reviewed_at = None
        self.enrollment_reviewed_by = None
        self.enrollment_note = ''

    def clean(self):
        if self.semester_id and self.program_id and self.semester.program_id != self.program_id:
            raise ValidationError({'semester': 'Ce semestre n’appartient pas à la filière choisie.'})


class Teacher(models.Model):
    """Profil enseignant (TEACHER)."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='teacher')
    institution = models.ForeignKey('academics.Institution', on_delete=models.PROTECT, related_name='teachers')

    class Meta:
        verbose_name = 'enseignant'

    def __str__(self):
        return self.user.get_full_name() or self.user.email


class InstitutionManager(models.Model):
    """Administrateur d'un établissement : gère sa structure et crée les comptes enseignants."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='institution_manager')
    institution = models.ForeignKey('academics.Institution', on_delete=models.CASCADE, related_name='managers')
    job_title = models.CharField('fonction', max_length=120, blank=True)

    class Meta:
        verbose_name = 'administrateur d’établissement'
        verbose_name_plural = 'administrateurs d’établissement'

    def __str__(self):
        return f'{self.user.get_full_name() or self.user.email} ({self.institution})'


def hash_token(raw):
    return hashlib.sha256(raw.encode()).hexdigest()


class Invitation(models.Model):
    """
    Invitation à activer un compte créé par un administrateur d'établissement.
    Seule l'empreinte SHA-256 du jeton est stockée : le lien n'est visible qu'au moment de sa création.
    """

    VALIDITY = timedelta(days=7)

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='invitations')
    institution = models.ForeignKey('academics.Institution', on_delete=models.CASCADE, related_name='invitations')
    created_by = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, related_name='invitations_sent'
    )
    token_hash = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    accepted_at = models.DateTimeField(null=True, blank=True)
    revoked = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'invitation'

    def __str__(self):
        return f'Invitation de {self.user.email}'

    @classmethod
    def issue(cls, user, institution, created_by):
        """Révoque les invitations précédentes et en crée une nouvelle. Renvoie (invitation, jeton brut)."""
        cls.objects.filter(user=user, accepted_at__isnull=True).update(revoked=True)
        raw = secrets.token_urlsafe(32)
        invitation = cls.objects.create(
            user=user, institution=institution, created_by=created_by,
            token_hash=hash_token(raw), expires_at=timezone.now() + cls.VALIDITY,
        )
        return invitation, raw

    @classmethod
    def find_valid(cls, raw):
        return (
            cls.objects.select_related('user', 'institution')
            .filter(token_hash=hash_token(raw or ''), accepted_at__isnull=True, revoked=False,
                    user__is_active=True,  # un compte désactivé ne se réactive pas avec un ancien lien
                    expires_at__gt=timezone.now())
            .first()
        )

    @property
    def is_pending(self):
        return self.accepted_at is None and not self.revoked and self.expires_at > timezone.now()


def invitation_url(raw):
    return f"{settings.FRONTEND_URL.rstrip('/')}/invitation/{raw}"
