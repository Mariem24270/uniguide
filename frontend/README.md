# UniGuide — Front-end

Page d'accueil de UniGuide : React + Vite, Tailwind CSS v4, Framer Motion, Lucide React.

## Démarrer

Le backend Django doit tourner en parallèle (voir `../backend/README.md`) :
les appels `/api` lui sont transmis par le proxy Vite.

```bash
npm install
cp .env.example .env.local   # VITE_GOOGLE_CLIENT_ID pour « Continuer avec Google »
npm run dev      # http://localhost:5173
npm run build    # build de production dans dist/
npm run lint     # oxlint
```

## Organisation

```
src/
├── App.jsx                  MotionConfig (respecte « réduire les animations »)
├── index.css                Thème Tailwind (@theme) : couleurs, polices, utilitaires
├── pages/
│   ├── Home.jsx             Page d'accueil (sections ci-dessous)
│   ├── Login.jsx            /connexion
│   ├── Register.jsx         /inscription (2 étapes : compte puis parcours)
│   ├── NotFound.jsx         404
│   ├── RegisterInstitution.jsx   /etablissement/inscription
│   ├── AcceptInvitation.jsx      /invitation/:jeton (activation d'un compte enseignant)
│   ├── institution/         Espace établissement (/etablissement/…) : vue d'ensemble,
│   │                        enseignants (invitations, affectations), filières et matières, étudiants
│   ├── teacher/             Espace enseignant (/enseignant/…) : tableau de bord, matières,
│   │                        éditeur de cours (chapitres, PDF), saisie des notes
│   └── student/             Espace étudiant (/etudiant/…)
│       ├── StudentDashboard.jsx   tableau de bord (moyenne, priorités, à venir…)
│       ├── Courses.jsx / CourseDetail.jsx   cours par matière, chapitres, PDF
│       ├── Grades.jsx             mes notes + historique des modifications
│       ├── Diagnosis.jsx          diagnostic expliqué, « données insuffisantes »
│       ├── Notifications.jsx      notifications (lues / non lues)
│       └── Profile.jsx            identité et parcours académique
├── auth/                    Session (AuthProvider, useAuth), Google, routes protégées par rôle,
│                            homePath.js (espace d'accueil selon le rôle)
├── hooks/useApi.js          Chargement d'une ressource API (data / error / loading / reload)
├── lib/api.js               Client API (JWT + renouvellement automatique, blobs)
├── lib/documents.js         Lecture / téléchargement des PDF protégés
├── lib/format.js            Dates, nombres, tailles au format français
├── components/
│   ├── app/                 AppLayout (commun aux 3 espaces, cf. data/spaces.js), ui (Card,
│   │                        StatusBadge…), Dialog, CopyField
│   ├── teacher/             SubjectCard, AssessmentDialog
│   ├── student/             PdfViewer, RequireProfile
│   ├── Navbar.jsx           Barre fixe, floutée au scroll, menu mobile plein écran
│   ├── Hero.jsx             Titre principal + illustrations flottantes
│   ├── Marquee.jsx          Bandeaux défilants croisés
│   ├── Features.jsx         Explorateur des 6 fonctionnalités (liste + panneau)
│   ├── features/            FeaturePanel + mini-maquettes animées (FeatureVisuals)
│   ├── HowItWorks.jsx       Timeline animée au défilement (4 étapes)
│   ├── About.jsx            Section « À propos »
│   ├── CallToAction.jsx     Section finale « Rejoindre UniGuide »
│   ├── Footer.jsx
│   ├── Logo.jsx
│   ├── illustrations/       SVG originaux (livre, crayon, ampoule, diplôme…)
│   ├── auth/                AuthLayout, GoogleButton, OrDivider
│   ├── app/                 AppLayout (barre latérale des espaces connectés)
│   ├── forms/               Champs de formulaire, AcademicFields
│   └── ui/                  Button, Floating, Reveal, SectionLabel
├── data/content.js          TOUT le texte de la page (liens, fonctionnalités, étapes…)
├── hooks/useMediaQuery.js
└── lib/motion.js            Courbe d'animation partagée
```

## Conventions

- **Texte** : modifier `src/data/content.js` plutôt que les composants.
- **Couleurs** : utiliser les classes du thème (`bg-forest-900`, `text-sun`, `bg-cream`,
  `bg-mint`, `bg-coral`, `bg-paper`). Pas de couleur codée en dur dans les composants.
- **Polices** : `font-poster` (gros titres condensés), `font-display` (titres),
  `font-serif` (mots en italique), `font-sans` (texte courant).
- **Illustrations** : elles prennent toute la largeur de leur parent ; régler la taille
  sur l'élément qui les entoure (souvent `<Floating className="w-32 …">`).
- **Animations** : `Reveal` pour une apparition au scroll, `Floating` pour un décor flottant.
