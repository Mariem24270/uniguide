from django.conf import settings
from django.db import models


class Quiz(models.Model):
    """
    QCM d'entraînement généré à partir des documents d'un cours.
    Il ne remplace jamais une note officielle : le score reste propre à son auteur.
    Les questions (avec réponses et explications) sont stockées côté serveur ;
    les bonnes réponses ne sont envoyées qu'après la soumission.
    """

    class Difficulty(models.TextChoices):
        EASY = 'easy', 'Facile'
        MEDIUM = 'medium', 'Intermédiaire'
        HARD = 'hard', 'Difficile'

    class Kind(models.TextChoices):
        SINGLE = 'single', 'Choix unique'
        MULTIPLE = 'multiple', 'Choix multiples'

    class Status(models.TextChoices):
        GENERATING = 'generating', 'En cours de génération'
        READY = 'ready', 'Prêt'
        FAILED = 'failed', 'Échec'

    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='quizzes')
    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='quizzes')
    chapter = models.ForeignKey(
        'courses.Chapter', on_delete=models.SET_NULL, null=True, blank=True, related_name='quizzes')
    difficulty = models.CharField('difficulté', max_length=10, choices=Difficulty.choices, default=Difficulty.MEDIUM)
    kind = models.CharField('type de questions', max_length=10, choices=Kind.choices, default=Kind.SINGLE)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.READY)
    requested = models.PositiveSmallIntegerField('questions demandées', default=0)
    error = models.TextField('erreur de génération', blank=True)
    warning = models.CharField('avertissement', max_length=300, blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    title = models.CharField('titre', max_length=200)
    questions = models.JSONField(default=list)
    sources = models.JSONField('documents utilisés', default=list)
    model = models.CharField('modèle', max_length=60, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    # Avant la soumission : réponses enregistrées au fil de l'eau (QCM « en cours »). Après : réponses corrigées.
    answers = models.JSONField(null=True, blank=True)
    is_retake = models.BooleanField('recommencé', default=False, help_text='Copie d’un QCM déjà généré.')
    score = models.PositiveSmallIntegerField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name = 'QCM'
        verbose_name_plural = 'QCM'

    def __str__(self):
        return self.title

    @property
    def total(self):
        return len(self.questions)


class BankQuestion(models.Model):
    """
    Question rédigée par l'enseignant pour un cours (et éventuellement un chapitre).
    Les QCM gratuits piochent d'abord ici : c'est la source la plus fiable, sans IA.
    """

    course = models.ForeignKey('courses.Course', on_delete=models.CASCADE, related_name='bank_questions')
    chapter = models.ForeignKey(
        'courses.Chapter', on_delete=models.SET_NULL, null=True, blank=True, related_name='bank_questions')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='+')
    question = models.TextField('question')
    choices = models.JSONField('propositions', default=list)
    answer = models.PositiveSmallIntegerField('bonne réponse (indice)')
    explanation = models.TextField('explication', blank=True)
    notion = models.CharField(max_length=80, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['chapter__order_number', 'created_at']
        verbose_name = 'question de la banque'
        verbose_name_plural = 'banque de questions'

    def __str__(self):
        return self.question[:80]

    def as_quiz_item(self):
        return {
            'question': self.question,
            'choices': list(self.choices),
            'answer': self.answer,
            'explanation': self.explanation or 'Question rédigée par l’enseignant du cours.',
            'notion': self.notion or (self.chapter.title[:80] if self.chapter_id else ''),
            'origin': 'bank',
        }
