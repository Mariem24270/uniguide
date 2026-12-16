# Mettre UniGuide en ligne

Il faut un serveur Linux (VPS) avec Docker, et un nom de domaine qui pointe vers son adresse IP.
Prévoir 2 Go de mémoire, ou environ 6 Go si le modèle d'IA des QCM tourne sur le même serveur.

## 1. Préparer le serveur

Pare-feu : n'ouvrir que les ports 22 (SSH), 80 et 443. PostgreSQL et Ollama ne sont jamais exposés.

```bash
git clone <adresse du dépôt> uniguide && cd uniguide
cp .env.example .env
chmod 600 .env
nano .env                  # remplir DOMAIN, les secrets, DJANGO_ADMIN_PATH et l'envoi d'e-mails
```

Créer les secrets sur le serveur, sans réutiliser ceux du développement :

```bash
openssl rand -hex 48       # DJANGO_SECRET_KEY
openssl rand -hex 24       # POSTGRES_PASSWORD
```

### Envoi des e-mails (obligatoire)

Chaque inscription doit être confirmée par e-mail, et « mot de passe oublié » envoie un lien.
Avec un compte Gmail réservé au projet : activer la validation en deux étapes, créer un
« mot de passe d'application » sur https://myaccount.google.com/apppasswords, puis dans `.env` :

```
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_HOST_USER=<adresse Gmail du projet>
EMAIL_HOST_PASSWORD=<mot de passe d'application, sans espaces>
```

Essai après le démarrage : `docker compose exec backend python manage.py sendtestemail <ton adresse>`

## 2. Démarrer

```bash
docker compose up -d --build
docker compose exec backend python manage.py createsuperuser
```

Le certificat HTTPS est obtenu et renouvelé automatiquement par Caddy.
Si une valeur obligatoire manque ou est dangereuse, l'application refuse de démarrer :
la raison est affichée par `docker compose logs backend`.

QCM par IA avec Ollama (gratuit) :

```bash
docker compose --profile ia up -d
docker compose exec ollama ollama pull qwen2.5:3b
```

## 3. Connexion Google (facultatif)

Dans Google Cloud Console, ajouter `https://<domaine>` aux « Origines JavaScript autorisées » du client OAuth,
remplir `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` dans `.env`, puis relancer `docker compose up -d --build`.

## 4. Avant d'ouvrir le site

- [ ] `https://<domaine>` s'ouvre avec le cadenas.
- [ ] Le compte super-administrateur a un mot de passe long, utilisé nulle part ailleurs.
- [ ] Aucun compte de démonstration : ne pas lancer `seed_demo`. Pour une présentation, définir `DEMO_PASSWORD`
      dans `.env` avec un mot de passe privé, et supprimer ces comptes ensuite.
- [ ] Une inscription de test reçoit bien son e-mail de confirmation.
- [ ] La première sauvegarde est faite et copiée hors du serveur.

## 5. Sauvegardes (à faire chaque jour)

```bash
docker compose exec -T db pg_dump -U uniguide uniguide | gzip > base-$(date +%F).sql.gz
docker compose exec -T backend tar cz -C /app media > fichiers-$(date +%F).tar.gz
```

Ces fichiers contiennent les notes des étudiants : les garder dans un endroit privé.

## 6. Mettre à jour

```bash
git pull && docker compose up -d --build
```

Les migrations de la base sont appliquées au démarrage. Faire une sauvegarde avant.

## Protections en place

| Sujet | Protection |
|---|---|
| Session | Jeton d'accès de 15 minutes en mémoire ; jeton de renouvellement en cookie `HttpOnly`, `Secure`, `SameSite=Strict`, à usage unique |
| Déconnexion, mot de passe | Session révoquée sur le serveur ; changer de mot de passe ferme tous les autres appareils |
| Essais de mots de passe | Blocage de 15 minutes après 5 échecs, y compris pour l'administration Django |
| Comptes | Adresse e-mail confirmée avant la première connexion ; lien de nouveau mot de passe valable 1 heure, une seule fois |
| Abus | Nombre de requêtes limité par adresse IP et par utilisateur |
| PDF | 10 Mo et 1000 pages au plus, ouverture vérifiée, nom aléatoire, téléchargement contrôlé par les droits |
| Navigateur | HTTPS forcé, HSTS, Content-Security-Policy, affichage dans un autre site interdit |
| Serveur | Application sans droits root, code en lecture seule, base sans accès Internet |

## Limites connues

- L'inscription indique si une adresse possède déjà un compte.
- `HSTS_SECONDS` vaut 30 jours ; l'augmenter (ainsi que dans `deploy/Caddyfile`) quand le site est stable.
