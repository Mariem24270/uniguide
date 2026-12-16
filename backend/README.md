# UniGuide — Backend (Django REST)

## Installation

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env            # puis remplir les valeurs
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_academics      # établissements / filières / semestres de démo
.venv/bin/python manage.py seed_demo           # comptes, cours, PDF, évaluations et notes de démo
.venv/bin/python manage.py createsuperuser     # accès à /admin
.venv/bin/python manage.py runserver           # http://127.0.0.1:8000
.venv/bin/python manage.py test                # tests
```

Le front-end (Vite) transmet automatiquement les appels `/api` à `http://127.0.0.1:8000`.

**Base de données** : SQLite par défaut. Pour PostgreSQL, renseigner `POSTGRES_DB`,
`POSTGRES_USER`, `POSTGRES_PASSWORD` dans `.env`, puis relancer `migrate`.

## API d'authentification

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/academics/structure/` | Établissements → filières → semestres (public) |
| POST | `/api/auth/register/` | Inscription e-mail + mot de passe |
| POST | `/api/auth/login/` | Connexion e-mail + mot de passe |
| POST | `/api/auth/google/` | Inscription / connexion avec Google |
| POST | `/api/auth/session/` | Renouvelle la session (cookie `HttpOnly`) et renvoie un jeton d'accès |
| DELETE | `/api/auth/session/` | Déconnexion : la session est révoquée sur le serveur |
| POST | `/api/auth/password/` | Changer son mot de passe (ferme les autres sessions) |
| POST | `/api/auth/password/forgot/` | Mot de passe oublié : envoie un lien valable 1 heure |
| POST | `/api/auth/password/reset/` | Choisir le nouveau mot de passe avec le jeton du lien |
| POST | `/api/auth/email/verify/` | Confirmer son adresse (obligatoire avant la première connexion) |
| POST | `/api/auth/email/resend/` | Renvoyer l'e-mail de confirmation |
| GET / PATCH | `/api/auth/me/` | Profil de l'utilisateur connecté |
| POST | `/api/auth/register-institution/` | Inscription d'un établissement et de son administrateur |
| GET / POST | `/api/auth/invitations/<jeton>/` | Lire une invitation / l'accepter (choix du mot de passe) |

Les réponses de connexion contiennent `user`, `access` (30 min) et `refresh` (7 jours).

## API de l'espace étudiant

Toutes ces routes exigent un jeton d'un compte **étudiant** (un enseignant reçoit 403).
Les cours et le diagnostic exigent aussi un parcours complet (filière + semestre).

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/student/dashboard/` | Synthèse : moyenne, priorités, dernières notes, cours récents, évaluations à venir |
| GET | `/api/student/subjects/` | Matières du semestre avec leurs cours publiés (UC03) |
| GET | `/api/student/courses/<id>/` | Détail d'un cours : chapitres et documents |
| GET | `/api/student/documents/<id>/file/` | PDF protégé (404 si le cours n'est pas celui de l'étudiant) |
| GET | `/api/student/grades/` | Notes **de l'étudiant connecté uniquement** (UC04, V04), avec historique des modifications |
| GET | `/api/student/diagnosis/` | Diagnostic à base de règles (UC05, §7.3) + carte des chapitres, actions classées, évaluations à simuler (`student/insights.py`) |
| GET / POST | `/api/coach/planning/` | Emploi du temps de révision sur 7 jours ; `POST {week: [{start, minutes} × 7]}` règle les disponibilités |
| PATCH | `/api/coach/sessions/<id>/` | `{done}` pour cocher, `{date, start}` pour déplacer (la séance ne bouge plus ensuite) |
| GET | `/api/notifications/` | Notifications (`?unread=1` pour les non lues) |
| PATCH | `/api/notifications/<id>/` | `{"is_read": true}` |
| POST | `/api/notifications/read-all/` | Tout marquer comme lu |

**Règles du diagnostic** (`student/diagnosis.py`) : notes ramenées sur 20 et pondérées ;
moyenne < 10 → prioritaire, < 12 → à surveiller, sinon solide ; tendance = dernière note
comparée aux précédentes (±1 point) ; fiabilité selon le nombre de notes. En dessous de
3 notes au total, le diagnostic l'indique au lieu de conclure.

**Traçabilité des notes** : toute saisie passe par `assessments.services.record_grade`
(validation 0 ≤ note ≤ note max, entrée dans `GradeHistory`), y compris depuis l'admin.

**Notifications automatiques** : nouvelle note et nouveau cours publié (`notifications/signals.py`).

**Fichiers** : les PDF sont stockés dans `media/` (ignoré par git) et ne sont jamais servis
publiquement ; ils passent par la vue protégée ci-dessus.

## Rôles et comptes

| Rôle | Création du compte | Espace |
|---|---|---|
| Étudiant | Inscription libre (e-mail ou Google), dans un établissement **actif** | `/etudiant` |
| Administrateur d'établissement | Inscription de l'établissement (`/etablissement/inscription`) ; l'établissement reste **en attente** jusqu'à sa validation dans `/admin` (action « Valider les établissements ») | `/etablissement` |
| Enseignant | Créé par l'administrateur de son établissement, **par invitation** : lien à usage unique valable 7 jours (seule l'empreinte SHA-256 du jeton est stockée). L'enseignant choisit son mot de passe ou se connecte avec Google | `/enseignant` |

Un enseignant ne gère que les matières qui lui sont **affectées pour l'année en cours**,
et seulement les étudiants inscrits dans le semestre de ces matières (cahier des charges §2).

## API de l'établissement (`/api/institution/`, administrateur d'un établissement actif)

| Méthode | Route | Rôle |
|---|---|---|
| GET | `overview/` | Statut, compteurs, mise en place (accessible même en attente) |
| GET / POST | `programs/` | Filières (création avec N semestres) |
| PATCH / DELETE | `programs/<id>/` | Renommer / supprimer (si vide) |
| GET / POST | `subjects/` | Matières (`?program=`, `?semester=`) |
| PATCH / DELETE | `subjects/<id>/` | Nom, coefficient / suppression (si aucun cours ni évaluation) |
| GET / POST | `teachers/` | Liste / invitation (renvoie `invite_url`, affiché une seule fois) |
| PATCH | `teachers/<id>/` | Nom, `is_active` (désactivation) |
| POST | `teachers/<id>/invitation/` | Nouveau lien (l'ancien est révoqué) |
| POST / DELETE | `assignments/`, `assignments/<id>/` | Affecter / retirer une matière (année en cours) |
| GET | `students/` | Étudiants inscrits (lecture seule) |

## API de l'enseignant (`/api/teacher/`)

| Méthode | Route | Rôle |
|---|---|---|
| GET | `dashboard/` | Matières, moyennes de classe, notes à saisir, évaluations à venir |
| GET | `subjects/<id>/`, `subjects/<id>/students/` | Détail d'une matière ; étudiants avec moyenne, statut, tendance |
| GET | `subjects/<id>/agenda/` | Évaluations du semestre (autres matières : type, matière et date seulement) |
| POST / GET / PATCH / DELETE | `courses/`, `courses/<id>/` | Cours (publier → notification des étudiants) |
| POST | `courses/<id>/chapters/`, `courses/<id>/documents/` | Chapitre ; dépôt PDF (multipart, 10 Mo, vrai PDF vérifié) |
| PATCH / DELETE | `chapters/<id>/`, `documents/<id>/` | Modifier / supprimer |
| POST / PATCH / DELETE | `assessments/`, `assessments/<id>/` | Évaluations (suppression impossible si notée) |
| GET / POST | `assessments/<id>/grades/` | Feuille de notes ; saisie groupée via `record_grade` (tout ou rien) |
| GET | `assessments/<id>/history/` | Historique des modifications |

## API des classes (`/api/classes/`, enseignant ou étudiant)

Une **classe** = une matière : l'enseignant y accède s'il en est affecté pour l'année en cours,
l'étudiant si elle appartient à son semestre (établissement actif uniquement). Sinon : 404.

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/api/classes/` | Mes classes (+ prochaine évaluation) |
| GET | `/api/classes/<id>/` | En-tête de la classe, évaluations à venir |
| GET | `/api/classes/<id>/stream/` | Flux : annonces + cours publiés, avec commentaires |
| POST | `/api/classes/<id>/posts/` | Publier une annonce (enseignant) → notifie les étudiants |
| PATCH / DELETE | `/api/classes/posts/<id>/` | Modifier / supprimer une annonce (enseignant) |
| POST | `/api/classes/<id>/comments/` | Commenter `{post ou course, body}` → notifie l'enseignant et l'auteur |
| DELETE | `/api/classes/comments/<id>/` | Supprimer : l'auteur ou l'enseignant de la classe |
| GET | `/api/classes/<id>/classwork/` | Cours (chapitres, PDF) et évaluations ; l'étudiant voit sa note |
| GET | `/api/classes/<id>/people/` | Enseignants et étudiants (e-mails visibles par l'enseignant seulement) |
| POST | `/api/institution/classes/` | (admin) Créer une classe : filière existante ou nouvelle + semestre + matière, affectée à l'enseignant |
| GET | `/api/classes/<id>/gradebook/` | Enseignant : grille étudiants × évaluations ; étudiant : ses notes uniquement |

## E-mails en développement

Sans `EMAIL_HOST`, les e-mails ne partent pas : ils sont écrits dans `backend/emails/`, avec le lien à ouvrir.

## Comptes de démo (après `seed_demo`, mot de passe `UniGuide-Demo-2026`)

- étudiant : `etudiant.demo@uniguide.test`
- enseignant : `enseignant.demo@uniguide.test`
- administrateur : `admin.demo@uniguide.test` (Université Démo des Sciences)
- un second enseignant, invité mais pas encore activé : son lien est affiché par la commande.

## Connexion avec Google — configuration

1. Ouvrir [Google Cloud Console](https://console.cloud.google.com/) → créer (ou choisir) un projet.
2. **API et services → Écran de consentement OAuth** : type « Externe », nom de l'application
   « UniGuide », e-mail d'assistance. Ajouter les comptes de test tant que l'application est en mode test.
3. **Identifiants → Créer des identifiants → ID client OAuth** → type **Application Web**.
4. **Origines JavaScript autorisées** : `http://localhost:5173` (et l'URL de production plus tard).
   Aucune URI de redirection n'est nécessaire (mode popup).
5. Copier l'ID client et le code secret :
   - `backend/.env` : `GOOGLE_CLIENT_ID=…` et `GOOGLE_CLIENT_SECRET=…`
   - `frontend/.env.local` : `VITE_GOOGLE_CLIENT_ID=…` (le même ID client)
6. Redémarrer le backend et `npm run dev`.

### Fonctionnement et sécurité

1. Le bouton « Continuer avec Google » ouvre la fenêtre Google (choix du compte, autorisation)
   via Google Identity Services et reçoit un **code d'autorisation** à usage unique.
2. Le front-end l'envoie à `POST /api/auth/google/` avec l'en-tête `X-Requested-With`
   (protection CSRF recommandée par Google).
3. Le backend échange le code contre un **ID token** avec le secret client (jamais exposé au navigateur),
   puis le vérifie : signature (clés publiques de Google), émetteur, audience = notre client ID,
   expiration, e-mail vérifié (`accounts/google.py`).
4. Le compte est récupéré (même identifiant Google), lié (même e-mail) ou créé comme étudiant
   (`accounts/services.py`). Un compte créé via Google complète ensuite son parcours académique
   depuis le tableau de bord.

## Inscription des étudiants : validation par l'établissement

Une inscription étudiante (formulaire ou Google) est une **demande** (`enrollment_status = pending`).
Tant qu'elle n'est pas validée, l'étudiant n'accède à aucune donnée de l'établissement
(classes, cours, PDF, notes, diagnostic, QCM) et n'apparaît dans aucune liste d'enseignant.
Changer d'établissement, de filière, de niveau ou de semestre renvoie une nouvelle demande.

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/institution/students/?status=pending` | Demandes en attente (`approved`, `rejected` aussi) |
| POST | `/api/institution/students/<id>/enrollment/` | `{"decision": "approve" \| "reject", "note": "motif"}` — horodaté, nominatif, notifie l'étudiant |

## QCM générés par IA (`/api/quizzes/`, étudiant inscrit ou enseignant)

Un étudiant génère un QCM à partir d'un cours **publié** de son semestre (un enseignant, sur ses propres
cours). Le QCM est rédigé par un vrai modèle d'IA **à partir du texte réel des supports du cours** :

1. `quizzes/ai.py` extrait le texte des PDF page par page (pypdf), plus la description du cours et le
   résumé du chapitre écrits par l'enseignant si les PDF sont trop courts ; le texte est découpé en extraits (`QUIZ_CHUNK_CHARS`).
2. Chaque extrait est envoyé au modèle avec l'ordre de n'utiliser que ce texte ; la sortie est un JSON
   contraint par schéma (`passage`, `page`, `notion`, `question`, `explanation`, `correct`, `wrong` : le texte des réponses,
   jamais un numéro). Django mélange ensuite les propositions.
3. Django valide chaque question : 4 propositions distinctes, nombre de bonnes réponses conforme au type
   (unique / multiple), et **ancrage** : le passage cité doit se retrouver dans le texte du cours, sinon la
   question est écartée. Avec Ollama, une **contre-vérification** (`QUIZ_VERIFY`) fait ensuite répondre le
   modèle à la question sans lui montrer le corrigé : s'il trouve autre chose, la question est rejetée.
   Cela réduit les erreurs sans les exclure. Si le cours est trop pauvre, la génération échoue avec un message clair au lieu
   d'inventer ; s'il manque des questions, le QCM est prêt avec un avertissement.
4. La génération tourne en tâche de fond (`quizzes/tasks.py`) : `POST` répond `202` et le front suit
   `status` (`generating` → `ready` / `failed`) et `progress`.

Bonnes réponses, explications, pages et passages ne sont renvoyés **qu'après soumission**. Le score
n'est jamais une note officielle. Un mode **sans IA** (`engine: "free"`) reste disponible : questions
tirées du texte des PDF. Les QCM sont réservés aux étudiants (403 pour un enseignant).

### Fournisseur d'IA (variables de `backend/.env`)

| Variable | Défaut | Rôle |
|---|---|---|
| `QUIZ_AI_PROVIDER` | `ollama` | `ollama` (open source, gratuit) ou `anthropic` (Claude, payant) |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Serveur Ollama, local ou distant |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Modèle installé avec `ollama pull` (ex. `qwen2.5:7b` sur un serveur plus puissant) |
| `OLLAMA_API_KEY` | vide | Jeton si le serveur distant est protégé (en-tête `Authorization: Bearer`) |
| `OLLAMA_TIMEOUT` | `900` | Secondes maximum par appel au modèle |
| `OLLAMA_NUM_CTX` | `8192` | Contexte demandé au modèle |
| `QUIZ_BATCH_SIZE` / `QUIZ_CHUNK_CHARS` | `3` / `6000` | Questions par appel / taille d'un extrait |
| `QUIZ_VERIFY` | `1` | Contre-vérification des réponses (`0` : plus rapide, moins fiable) |
| `QUIZ_MAX_QUESTIONS` / `QUIZ_DAILY_LIMIT` | `30` / `10` | Maximum par QCM / générations IA par jour |
| `ANTHROPIC_API_KEY`, `QUIZ_MODEL` | | Uniquement si `QUIZ_AI_PROVIDER=anthropic` |

Démarrer l'IA en local (sans droits administrateur) :

```bash
# une seule fois : installer Ollama dans ~/.local/ollama, puis télécharger le modèle (~2 Go)
mkdir -p ~/.local/ollama && curl -fsSL https://ollama.com/download/ollama-linux-amd64.tar.zst | zstd -d | tar -xf - -C ~/.local/ollama
~/.local/ollama/bin/ollama serve &        # à laisser tourner pendant l'utilisation
~/.local/ollama/bin/ollama pull qwen2.5:3b
```

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/quizzes/` | Cours disponibles, historique, statistiques, état du modèle (`ai`) |
| POST | `/api/quizzes/` | `{"course", "chapter"?, "difficulty": "easy\|medium\|hard", "count": 3–30, "kind": "single\|multiple", "engine": "ai\|free"}` → `202` (IA) ou `201` (sans IA) |
| GET / DELETE | `/api/quizzes/<id>/` | QCM : `status`, `progress`, questions sans réponses tant qu'il n'est pas soumis |
| PUT | `/api/quizzes/<id>/draft/` | `{"answers": […]}` : enregistre les réponses en cours (QCM « en cours », repris plus tard) ; `409` une fois corrigé |
| POST | `/api/quizzes/<id>/retake/` | Recommence un QCM corrigé : copie mélangée, l'ancien score est conservé, ne compte pas dans la limite IA |
| POST | `/api/quizzes/<id>/submit/` | `{"answers": [indice, [indices], ou null, …]}` → score, corrigé, explications, passages et points à réviser (`review`) |
