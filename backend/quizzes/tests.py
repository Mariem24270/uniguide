import shutil
from datetime import timedelta
import tempfile
from unittest import mock

from django.core.files.base import ContentFile
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from academics.models import AcademicYear, Institution, Program, Semester, Subject, TeachingAssignment
from accounts.models import Student, Teacher, User
from courses.models import Chapter, Course, CourseDocument
from courses.simple_pdf import build_pdf

from . import ai, generator
from .models import Quiz

MEDIA = tempfile.mkdtemp()

RICH_SECTIONS = [
    ('Boucle for', 'Elle répète un bloc un nombre de fois connu à l’avance grâce à un compteur.'),
    ('Boucle while', 'Elle répète un bloc tant que sa condition reste vraie, puis elle s’arrête.'),
    ('Tableau', 'Un tableau regroupe des valeurs du même type, repérées par un indice entier.'),
    ('Fonction', 'Une fonction regroupe des instructions réutilisables et peut renvoyer une valeur.'),
    ('Récursivité', 'Une fonction récursive s’appelle elle-même et possède toujours un cas de base.'),
]


def q(question, answers, passage, notion='Boucles', page=1):
    texts = [f'Proposition {x} : {question}' for x in 'ABCD']
    return {'passage': passage, 'page': page, 'notion': notion, 'question': question,
            'explanation': 'Explication tirée du cours.', 'correct': [texts[i] for i in answers],
            'wrong': [t for i, t in enumerate(texts) if i not in answers]}


GOOD = [
    q('Que fait une boucle while ?', [1], 'Elle répète un bloc tant que sa condition reste vraie'),
    q('Que regroupe un tableau ?', [2], 'Un tableau regroupe des valeurs du même type, repérées par un indice entier',
      notion='Tableaux'),
    q('Que possède toujours une fonction récursive ?', [0], 'Une fonction récursive s’appelle elle-même et possède '
      'toujours un cas de base', notion='Récursivité'),
]
INVENTED = q('Qui a inventé Python ?', [0], 'Guido van Rossum a créé Python en 1991 aux Pays-Bas')
TWO_ANSWERS = q('Question à deux réponses en mode unique ?', [0, 1], 'Elle répète un bloc tant que sa condition')


def ollama_reply(payload):
    import json
    res = mock.Mock(status_code=200)
    res.json.return_value = {'message': {'role': 'assistant', 'content': json.dumps(payload)}}
    return res


def ollama_tags(models=('qwen2.5:3b',)):
    res = mock.Mock(status_code=200)
    res.raise_for_status.return_value = None
    res.json.return_value = {'models': [{'name': m, 'model': m} for m in models]}
    return res


@override_settings(MEDIA_ROOT=MEDIA, QUIZ_AI_PROVIDER='ollama', OLLAMA_MODEL='qwen2.5:3b', QUIZ_ASYNC=False, QUIZ_VERIFY=False,
                   QUIZ_DAILY_LIMIT=3, QUIZ_BATCH_SIZE=5)
class QuizTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        inst = Institution.objects.create(name='Inst', status='active')
        prog = Program.objects.create(institution=inst, name='Info')
        s1 = Semester.objects.create(program=prog, name='S1', order=1)
        s2 = Semester.objects.create(program=prog, name='S2', order=2)
        algo = Subject.objects.create(semester=s1, name='Algo')
        other = Subject.objects.create(semester=s2, name='Réseaux')
        prof = User.objects.create_user(username='prof', email='prof@x.test', password='p-12345678', role='teacher')
        teacher = Teacher.objects.create(user=prof, institution=inst)
        TeachingAssignment.objects.create(teacher=teacher, subject=algo, academic_year=AcademicYear.current())
        self.prof = prof
        self.course = Course.objects.create(subject=algo, teacher=teacher, title='Boucles')
        self.chapter = Chapter.objects.create(course=self.course, title='La boucle for', order_number=1)
        pdf = build_pdf('Boucles', [('for', 'Une boucle for répète un bloc.')], 'Algo')
        doc = CourseDocument(course=self.course, chapter=self.chapter, title='Chapitre 1')
        doc.file.save('ch1.pdf', ContentFile(pdf), save=True)
        self.empty_course = Course.objects.create(subject=algo, teacher=teacher, title='Sans PDF')
        self.foreign = Course.objects.create(subject=other, title='Autre semestre')
        self.alice = self.make_student('alice', s1, 'approved')
        self.pending = self.make_student('paul', s1, 'pending')
        ai._status_cache['value'] = None

    def make_student(self, name, semester, enrollment):
        user = User.objects.create_user(username=name, email=f'{name}@x.test', password='p-12345678')
        Student.objects.create(user=user, program=semester.program, semester=semester, level='L1',
                               enrollment_status=enrollment)
        return user

    def client_for(self, user):
        c = APIClient()
        c.force_authenticate(user)
        return c

    def generate(self, user, payload=None, tags=None, **data):
        payload = payload if payload is not None else {'insufficient': False, 'reason': '', 'questions': GOOD}
        with mock.patch('quizzes.ai.requests.get', return_value=tags or ollama_tags()), \
                mock.patch('quizzes.ai.requests.post', return_value=ollama_reply(payload)) as call:
            res = self.client_for(user).post('/api/quizzes/', {'course': self.course.id, 'count': 3, 'engine': 'ai',
                                                               **data}, format='json')
        return res, call

    def test_ai_generation_is_grounded_and_hides_answers(self):
        self.add_rich_pdf()
        payload = {'insufficient': False, 'reason': '', 'questions': [INVENTED, TWO_ANSWERS, *GOOD]}
        res, call = self.generate(self.alice, payload, chapter=self.chapter.id, difficulty='hard')
        self.assertEqual(res.status_code, 202, res.data)
        quiz = Quiz.objects.get(pk=res.data['id'])
        self.assertEqual(quiz.status, Quiz.Status.READY, quiz.error)
        self.assertEqual(quiz.model, 'qwen2.5:3b')
        # Le vrai texte du cours est envoyé au modèle, avec le schéma JSON imposé.
        body = call.call_args.kwargs['json']
        prompt = body['messages'][1]['content']
        self.assertIn('indice entier', prompt)
        self.assertIn('[page', prompt)
        self.assertIn('DIFFICILE', prompt)
        self.assertEqual(body['format'], ai.bounded_schema(3, 'single'))
        # Sortie bornée : un petit modèle ne peut pas écrire indéfiniment.
        self.assertLess(body['options']['num_predict'], 2000)
        # La question inventée (passage absent du cours) et celle à deux réponses sont écartées.
        texts = [x['question'] for x in quiz.questions]
        self.assertNotIn(INVENTED['question'], texts)
        self.assertNotIn(TWO_ANSWERS['question'], texts)
        self.assertEqual(len(texts), 3)
        self.assertTrue(all(x['page'] == 1 and x['document'] == 'Résumé' for x in quiz.questions))

        alice = self.client_for(self.alice)
        shown = alice.get(f'/api/quizzes/{quiz.id}/').data
        self.assertEqual(shown['status'], 'ready')
        for item in shown['questions']:
            for secret in ('answers', 'answer', 'explanation', 'passage', 'page'):
                self.assertNotIn(secret, item)

        answers = [x['answers'][0] for x in quiz.questions]
        answers[0] = (answers[0] + 1) % 4  # une erreur volontaire
        done = alice.post(f'/api/quizzes/{quiz.id}/submit/', {'answers': answers}, format='json').data
        self.assertEqual(done['score'], 2)
        self.assertFalse(done['questions'][0]['correct'])
        self.assertTrue(done['questions'][0]['passage'])
        self.assertEqual(done['review'][0]['questions'], [1])
        self.assertEqual(done['review'][0]['pages'], [{'document': 'Résumé', 'page': 1}])
        self.assertEqual(alice.post(f'/api/quizzes/{quiz.id}/submit/', {'answers': answers},
                                    format='json').status_code, 409)

    def test_multiple_choice_quiz(self):
        self.add_rich_pdf()
        multi = [q('Quelles affirmations sur les boucles sont vraies ?', [0, 2],
                   'Elle répète un bloc tant que sa condition reste vraie, puis elle s’arrête'),
                 q('Quelles affirmations sur les fonctions sont vraies ?', [1, 3],
                   'Une fonction regroupe des instructions réutilisables et peut renvoyer une valeur'),
                 q('Quelles affirmations sur la récursivité sont vraies ?', [0, 1, 3],
                   'Une fonction récursive s’appelle elle-même et possède toujours un cas de base')]
        res, _ = self.generate(self.alice, {'insufficient': False, 'reason': '', 'questions': [*GOOD, *multi]},
                               kind='multiple')
        quiz = Quiz.objects.get(pk=res.data['id'])
        self.assertEqual(quiz.status, 'ready', quiz.error)
        self.assertEqual(len(quiz.questions), 3)  # les questions à une seule réponse sont écartées
        self.assertTrue(all(len(x['answers']) >= 2 for x in quiz.questions))
        self.assertTrue(self.client_for(self.alice).get(f'/api/quizzes/{quiz.id}/').data['questions'][0]['multiple'])
        answers = [x['answers'] for x in quiz.questions]
        answers[1] = answers[1][:1]  # réponse incomplète = fausse
        done = self.client_for(self.alice).post(f'/api/quizzes/{quiz.id}/submit/', {'answers': answers}, format='json')
        self.assertEqual(done.data['score'], 2)

    def test_poor_course_is_reported_not_invented(self):
        # Le seul PDF du chapitre tient en une phrase : l'IA n'est même pas appelée.
        res, call = self.generate(self.alice, chapter=self.chapter.id)
        quiz = Quiz.objects.get(pk=res.data['id'])
        self.assertEqual(quiz.status, 'failed')
        self.assertIn('pas assez de texte', quiz.error)
        call.assert_not_called()
        # Le modèle signale lui-même un extrait insuffisant et ne produit rien de fiable.
        self.add_rich_pdf()
        res, _ = self.generate(self.alice, {'insufficient': True, 'reason': 'l’extrait ne parle que des boucles',
                                            'questions': [INVENTED]})
        quiz = Quiz.objects.get(pk=res.data['id'])
        self.assertEqual(quiz.status, 'failed')
        self.assertIn('ne parle que des boucles', quiz.error)
        # Moins de questions fiables que demandé : QCM prêt mais avec un avertissement.
        res, _ = self.generate(self.alice, count=5)
        quiz = Quiz.objects.get(pk=res.data['id'])
        self.assertEqual((quiz.status, len(quiz.questions)), ('ready', 3))
        self.assertIn('3 question(s) sur les 5', quiz.warning)

    def test_scope_and_enrollment(self):
        self.add_rich_pdf()
        self.assertEqual(self.client_for(self.pending).get('/api/quizzes/').status_code, 403)
        res, _ = self.generate(self.alice, course=self.foreign.id)
        self.assertEqual(res.status_code, 404)
        res, _ = self.generate(self.alice, course=self.empty_course.id)
        self.assertEqual(res.status_code, 400)
        # Cours non publié : invisible pour l'étudiant.
        Course.objects.filter(pk=self.course.pk).update(is_published=False)
        self.assertEqual(self.generate(self.alice)[0].status_code, 404)

    def test_limits_and_concurrency(self):
        self.add_rich_pdf()
        for _ in range(3):
            self.assertEqual(self.generate(self.alice)[0].status_code, 202)
        self.assertEqual(self.generate(self.alice)[0].status_code, 429)
        self.assertEqual(self.generate(self.alice, count=99)[0].status_code, 400)
        Quiz.objects.filter(owner=self.alice).delete()
        running = Quiz.objects.create(owner=self.alice, course=self.course, title='x', status='generating', requested=5)
        self.assertEqual(self.generate(self.alice)[0].status_code, 409)
        # Une génération interrompue depuis longtemps est marquée en échec et ne bloque plus.
        Quiz.objects.filter(pk=running.pk).update(updated_at=timezone.now() - timedelta(hours=2))
        self.assertEqual(self.generate(self.alice)[0].status_code, 202)
        self.assertEqual(Quiz.objects.get(pk=running.pk).status, 'failed')

    def test_ai_unavailable(self):
        self.add_rich_pdf()
        import requests
        with mock.patch('quizzes.ai.requests.get', side_effect=requests.ConnectionError):
            listing = self.client_for(self.alice).get('/api/quizzes/').data
        self.assertFalse(listing['ai']['available'])
        self.assertIn('ollama serve', listing['ai']['reason'])
        ai._status_cache['value'] = None
        res, call = self.generate(self.alice, tags=ollama_tags(['llama3:8b']))
        self.assertEqual(res.status_code, 503)
        self.assertIn('ollama pull qwen2.5:3b', res.data['detail'])
        call.assert_not_called()
        # Le serveur tombe pendant la génération : échec propre, sans plantage.
        ai._status_cache['value'] = None
        with mock.patch('quizzes.ai.requests.get', return_value=ollama_tags()), \
                mock.patch('quizzes.ai.requests.post', side_effect=requests.ConnectionError):
            res = self.client_for(self.alice).post('/api/quizzes/', {'course': self.course.id, 'engine': 'ai'},
                                                   format='json')
        quiz = Quiz.objects.get(pk=res.data['id'])
        self.assertEqual(quiz.status, 'failed')
        self.assertIn('injoignable', quiz.error)

    def add_rich_pdf(self):
        sections = RICH_SECTIONS
        doc = CourseDocument(course=self.course, chapter=self.chapter, title='Résumé')
        doc.file.save('resume.pdf', ContentFile(build_pdf('Résumé', sections, 'Algo')), save=True)

    def test_free_mode_without_ai(self):
        self.add_rich_pdf()
        from .models import BankQuestion
        BankQuestion.objects.create(course=self.course, chapter=self.chapter, question='Indice du premier élément ?',
                                    choices=['0', '1', '-1', '2'], answer=0, explanation='En Python, on part de 0.')
        res, call = self.generate(self.alice, chapter=self.chapter.id, engine='free', count=10)
        call.assert_not_called()
        self.assertEqual(res.status_code, 201, res.data)
        self.assertEqual(res.data['model'], 'gratuit')
        texts = [q['question'] for q in res.data['questions']]
        self.assertIn('Indice du premier élément ?', texts)  # la banque de l'enseignant passe en premier
        self.assertGreaterEqual(len(texts), 4)
        self.assertNotIn('answer', res.data['questions'][0])
        # La correction fonctionne comme pour un QCM IA, et le mode gratuit n'entame pas la limite IA.
        quiz = Quiz.objects.get(pk=res.data['id'])
        answers = [x['answer'] for x in quiz.questions]
        done = self.client_for(self.alice).post(f"/api/quizzes/{quiz.id}/submit/", {'answers': answers}, format='json')
        self.assertEqual(done.data['score'], len(answers))
        for x in quiz.questions:
            self.assertEqual(len(set(x['choices'])), len(x['choices']))
            self.assertTrue(x['explanation'])
        self.assertEqual(self.client_for(self.alice).get('/api/quizzes/').data['remaining_today'], 3)

    def test_draft_is_saved_and_resumed(self):
        self.add_rich_pdf()
        res, _ = self.generate(self.alice)
        url = f"/api/quizzes/{res.data['id']}/"
        alice = self.client_for(self.alice)
        self.assertEqual(alice.get(url).data['draft'], [])
        saved = alice.put(f'{url}draft/', {'answers': [2, None, None]}, format='json')
        self.assertEqual((saved.status_code, saved.data['answered']), (200, 1), saved.data)
        shown = alice.get(url).data
        self.assertEqual(shown['draft'], [[2], [], []])
        self.assertIsNone(shown['score'])
        self.assertNotIn('answers', shown['questions'][0])
        row = alice.get('/api/quizzes/').data
        self.assertEqual(row['quizzes'][0]['answered'], 1)
        self.assertEqual(row['stats']['completed'], 0)
        # Personne d'autre n'y touche ; un QCM corrigé n'est plus modifiable.
        self.assertEqual(self.client_for(self.prof).put(f'{url}draft/', {'answers': [0]}, format='json').status_code, 404)
        self.assertEqual(alice.put(f'{url}draft/', {'answers': [9]}, format='json').status_code, 400)
        done = alice.post(f'{url}submit/', {'answers': [0, 0, 0]}, format='json').data
        self.assertEqual(alice.put(f'{url}draft/', {'answers': [1, 1, 1]}, format='json').status_code, 409)
        self.assertEqual(alice.get(url).data['score'], done['score'])

    def test_retake_keeps_the_first_result(self):
        self.add_rich_pdf()
        res, _ = self.generate(self.alice)
        first = Quiz.objects.get(pk=res.data['id'])
        alice = self.client_for(self.alice)
        self.assertEqual(alice.post(f'/api/quizzes/{first.id}/retake/').status_code, 409)  # pas encore terminé
        alice.post(f'/api/quizzes/{first.id}/submit/', {'answers': [x['answers'] for x in first.questions]}, format='json')
        self.assertEqual(self.client_for(self.prof).post(f'/api/quizzes/{first.id}/retake/').status_code, 404)
        res = alice.post(f'/api/quizzes/{first.id}/retake/')
        self.assertEqual(res.status_code, 201, res.data)
        self.assertNotIn('answers', res.data['questions'][0])
        second = Quiz.objects.get(pk=res.data['id'])
        self.assertIsNone(second.submitted_at)

        def key(quiz):  # bonne réponse (texte) de chaque question, quel que soit le mélange
            return {x['question']: {x['choices'][i] for i in x['answers']} for x in quiz.questions}
        self.assertEqual(key(first), key(second))
        first.refresh_from_db()
        self.assertEqual(first.score, 3)
        self.assertEqual(alice.get('/api/quizzes/').data['remaining_today'], 2)  # recommencer ne coûte rien

    def test_free_mode_needs_content(self):
        res, call = self.generate(self.alice, course=self.empty_course.id, engine='free')
        call.assert_not_called()
        self.assertEqual(res.status_code, 422)
        self.assertIn('texte', res.data['detail'])

    def test_teachers_have_no_quiz_access(self):
        prof = self.client_for(self.prof)
        self.assertEqual(prof.get('/api/quizzes/').status_code, 403)
        self.assertEqual(self.generate(self.prof)[0].status_code, 403)
        self.assertEqual(prof.get(f'/api/quizzes/bank/?course={self.course.id}').status_code, 404)

    @override_settings(QUIZ_VERIFY=True)
    def test_wrong_answer_keys_are_rejected(self):
        self.add_rich_pdf()
        chunk = ai.course_pages(self.course, None, list(self.course.documents.all()))
        item = ai.clean_question(GOOD[0], 'single', chunk)
        right, wrong = GOOD[0]['correct'][0], GOOD[0]['wrong'][0]
        self.assertEqual(item['choices'][item['answers'][0]], right)
        for found, expected in ((right, True), (wrong, False)):
            with mock.patch('quizzes.ai.requests.post',
                            return_value=ollama_reply({'reasoning': '…', 'answer': found})) as call:
                self.assertIs(ai.passes_check(item, chunk), expected)
            # Le corrigé n'est jamais montré au modèle qui vérifie.
            self.assertNotIn('Explication tirée', call.call_args.kwargs['json']['messages'][1]['content'])
        # Choix multiples : chaque affirmation est jugée vraie ou fausse.
        multi = ai.clean_question(q('Quelles affirmations sont vraies ?', [0, 2], GOOD[0]['passage']), 'multiple', chunk)
        verdicts = {f'affirmation_{i + 1}': 'vraie' if i in multi['answers'] else 'fausse' for i in range(4)}
        for reply, expected in ((verdicts, True), (dict.fromkeys(verdicts, 'vraie'), False)):
            with mock.patch('quizzes.ai.requests.post', return_value=ollama_reply(reply)):
                self.assertIs(ai.passes_check(multi, chunk), expected)

    def test_letters_instead_of_texts_are_rejected(self):
        chunk = [{'doc': 'D', 'page': 1, 'text': GOOD[0]['passage']}]
        self.assertIsNone(ai.clean_question({**GOOD[0], 'correct': ['A'], 'wrong': ['B', 'C', 'D']}, 'single', chunk))

    def test_equal_numeric_choices_are_rejected(self):
        chunk = [{'doc': 'D', 'page': 1, 'text': GOOD[0]['passage']}]

        def clean(right, *wrong):
            return ai.clean_question({**GOOD[0], 'correct': [right], 'wrong': list(wrong)}, 'single', chunk)

        self.assertIsNone(clean('3 × 4', '2 × 5', '4 × 3', '3 × 3'))
        self.assertIsNone(clean('5! / (2! 3!)', '5! / (3! 2!)', '5! / 2!', '5!'))
        self.assertIsNone(clean('C(5, 3) = 10', 'C(5, 2) = 10', 'C(5, 1) = 5', 'C(5, 3) = 15'))
        self.assertIsNotNone(clean('0,7', '0.5', '1.0', '0.3'))
        self.assertIsNotNone(clean('E(X) = np', 'E(X) = p', 'E(X) = n', 'E(X) = pn²'))

    def test_truncated_output_keeps_complete_questions(self):
        import json
        text = json.dumps({'insufficient': False, 'reason': '', 'questions': GOOD})
        cut = text[:text.index(json.dumps(GOOD[2])) + 40]
        self.assertEqual(ai._parse_output(cut)['questions'], GOOD[:2])
        self.assertEqual(ai._parse_output('n’importe quoi')['questions'], [])

    def test_clean_rejects_bad_answers(self):
        bad = {'questions': [{'question': 'Q', 'choices': ['a', 'b', 'c', 'd'], 'answer': 7}]}
        self.assertEqual(generator._clean(bad, 5), [])
