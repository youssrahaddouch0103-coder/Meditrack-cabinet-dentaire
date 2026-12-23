# MediTrack

Application web de gestion d'un cabinet dentaire : prise de rendez-vous en ligne, agenda des dentistes, dossiers patients avec schéma dentaire, comptes-rendus de consultation, ordonnances PDF vérifiables, plans de traitement et devis, stock des fournitures et tableaux de bord d'activité.

Projet de Systèmes d'Information, ENSAM Meknès, ILSI-4A (encadrant : Pr. S. Amri).
Équipe : Youssra Haddouch (Scrum Master, front-end) · Malak El Moussadak (back-end, sécurité, UML) · Ikram Ech-Charqy (DevOps, qualité, recette).

- Stack : **MEAN** — MongoDB 7 · Express 4 · Angular 17 · Node.js 20 · Docker Compose · Nginx
- Backlog : projet Jira **MTD**, 4 sprints d'une semaine (Scrum)
- Documentation : [architecture technique](docs/architecture.md) · [guide de déploiement Docker](docs/deploiement-docker.md) · [scénario de démo](docs/scenario-demo.md) · [diagrammes UML et BPMN](docs/uml)

## Sommaire

1. [Fonctionnalités par rôle](#fonctionnalités-par-rôle)
2. [Architecture et structure du dépôt](#architecture-et-structure-du-dépôt)
3. [Lancer avec Docker (recommandé)](#lancer-avec-docker-recommandé)
4. [Données et comptes de démo](#données-et-comptes-de-démo)
5. [Lancer en développement](#lancer-en-développement)
6. [Tests et qualité](#tests-et-qualité)
7. [Variables d'environnement](#variables-denvironnement)
8. [API REST](#api-rest)
9. [Sécurité](#sécurité)
10. [Convention Git](#convention-git)
11. [Annexe : docker-compose.yml](#annexe--docker-composeyml)

## Fonctionnalités par rôle

| Rôle | Ce qu'il peut faire |
|---|---|
| **Visiteur** | Consulter le site du cabinet (spécialités, soins, équipe, contact), créer un compte patient. |
| **Patient** | Réserver un rendez-vous en temps réel (choix du dentiste et du créneau libre), recevoir un e-mail de confirmation et un rappel SMS la veille, annuler ou déplacer son rendez-vous, consulter son dossier en lecture seule (identité, rubriques médicales, schéma dentaire, plans de traitement et devis, ordonnances) et le télécharger en PDF. |
| **Dentiste** | Créer et tenir les dossiers patients (rubriques médicales chiffrées, schéma dentaire, historique), rattacher un dossier au compte en ligne du patient, gérer ses disponibilités, suivre son agenda (jour, semaine, mois, glisser-déposer pour déplacer), rédiger le compte-rendu de consultation, émettre des ordonnances PDF avec QR code de vérification, proposer des plans de traitement et devis, suivre son activité (tableau de bord par semaine ou par mois). |
| **Assistant(e)** | Rechercher et consulter les dossiers patients, gérer le stock des fournitures avec alerte de seuil minimal. |
| **Administrateur** | Gérer les comptes du personnel (rôles, activation) et consulter les rapports d'activité par spécialité, exportables en CSV. |

Toute personne peut vérifier l'authenticité d'une ordonnance en scannant son QR code (`/verifier-ordonnance/:code`).

## Architecture et structure du dépôt

```
Navigateur ──► web (Nginx : Angular compilé) ──/api──► api (Express) ──► mongo (MongoDB 7)
```

```
frontend/              Angular 17 (composants standalone)
  src/app/pages          pages : accueil, inscription, mon-dossier, espace de gestion (admin/*)
  src/app/services       appels HTTP vers l'API
  src/app/guards         garde d'authentification et de rôle
  src/app/interceptors   ajout du jeton JWT, gestion des 401
backend/               API Express + Mongoose
  src/config             variables d'environnement, connexion MongoDB
  src/routes             routes, montées sous /api
  src/controllers        logique des routes
  src/services           PDF, e-mails, SMS, chiffrement, 2FA, rappels
  src/models             schémas Mongoose
  src/middlewares        authentification JWT, rôles, validation, erreurs
  src/validators         règles express-validator
  src/seed               données initiales et données de démo
  tests/                 tests Jest + Supertest (MongoDB en mémoire)
e2e/                   tests de bout en bout Cypress (lancés sur la pile Docker)
docs/                  architecture, déploiement, scénario de démo, UML
.github/workflows/     intégration continue (tests, couverture, e2e)
docker-compose.yml     orchestration mongo + api + web
```

Détails : [docs/architecture.md](docs/architecture.md).

## Lancer avec Docker (recommandé)

Prérequis : Docker Desktop (Windows, macOS) ou Docker Engine avec Compose v2, et le port 8080 libre.

```bash
git clone https://github.com/youssrahaddouch0103-coder/meditrack-cabinet-dentaire.git
cd meditrack-cabinet-dentaire
cp .env.example .env            # Windows PowerShell : copy .env.example .env
```

Dans `.env`, remplir au minimum `JWT_SECRET`, `ENCRYPTION_KEY` et `ADMIN_PASSWORD` (les commandes pour générer les clés sont dans le fichier). Pour une démo, on peut aussi fixer `SEED_DOCTOR_PASSWORD` et `DEMO_PASSWORD`.

```bash
docker compose up -d --build              # mongo + api + web
docker compose exec api npm run seed      # admin, spécialités, Dr Tarik (une seule fois)
docker compose exec api npm run seed:demo # patients, rendez-vous, consultations de démo (facultatif)
```

Le site est sur **http://localhost:8080** et l'espace de gestion sur **http://localhost:8080/admin/connexion**.
Nginx sert le front et relaie `/api` vers l'API ; MongoDB et l'API ne sont pas exposés à l'extérieur.
Les données sont gardées dans les volumes `mongo-data` et `uploads` (`docker compose down` les conserve, `docker compose down -v` les supprime).

Connexion en deux étapes : avec `TWO_FACTOR_ENABLED=true` et sans SMTP, le code à 6 chiffres s'affiche dans `docker compose logs api`. Pour une démo sans e-mail, mettre `TWO_FACTOR_ENABLED=false`.

Guide complet et dépannage : [docs/deploiement-docker.md](docs/deploiement-docker.md).

## Données et comptes de démo

`npm run seed` crée l'administrateur, les spécialités et le Dr Tarik. `npm run seed:demo` (après le seed) ajoute un jeu de données réaliste et peut être relancé sans créer de doublons :

- une deuxième dentiste (Dr Nadia Berrada, orthodontiste) et une assistante ;
- les disponibilités des deux dentistes (lundi–vendredi 9 h–12 h 30 et 14 h–18 h, samedi 9 h–12 h, créneaux de 30 min) ;
- 5 dossiers patients avec schéma dentaire, dont 4 rattachés à un compte en ligne ;
- 18 rendez-vous répartis sur les cinq dernières semaines et les dix prochains jours (dont 3 annulés), 5 comptes-rendus, une ordonnance, 2 plans de traitement ;
- 6 fournitures en stock, dont 2 sous le seuil minimal.

Aucun e-mail ni SMS n'est envoyé pour ces données.

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | `ADMIN_EMAIL` (admin@meditrack.local) | `ADMIN_PASSWORD` |
| Dentiste | tarik@meditrack.ma | `SEED_DOCTOR_PASSWORD` |
| Dentiste (orthodontiste) | nadia.berrada@meditrack.ma | `DEMO_PASSWORD` |
| Assistante | assistant@meditrack.ma | `DEMO_PASSWORD` |
| Patiente | sara.alaoui@example.com | `DEMO_PASSWORD` |
| Patient | omar.bennani@example.com | `DEMO_PASSWORD` |

Si `SEED_DOCTOR_PASSWORD` ou `DEMO_PASSWORD` sont vides, le seed génère un mot de passe et l'affiche une seule fois.
Le déroulé de la démo est décrit dans [docs/scenario-demo.md](docs/scenario-demo.md).

## Lancer en développement

Il faut Node.js 20 et une base MongoDB sur `localhost:27017` (par exemple `docker compose up -d mongo` en exposant le port, ou une installation locale).

```bash
cp .env.example .env                                         # remplir JWT_SECRET, ENCRYPTION_KEY, ADMIN_PASSWORD
cd backend && npm install && npm run seed && npm run dev     # API sur http://localhost:3000
cd frontend && npm install && npm start                      # front sur http://localhost:4200 (proxy /api -> 3000)
```

## Tests et qualité

| Commande | Contenu |
|---|---|
| `cd backend && npm test` | tests de l'API (Jest + Supertest, MongoDB en mémoire, aucune base à lancer) |
| `cd backend && npm run test:coverage` | idem avec couverture (seuil minimal 60 %, environ 95 % des lignes couvertes) |
| `cd frontend && npm run test:ci` | tests unitaires Angular (Karma + Jasmine, Chrome headless, couverture dans `coverage/frontend`) |
| `npm test --prefix e2e` | tests de bout en bout Cypress, sur la pile Docker démarrée (voir `e2e/`) |

Le workflow GitHub Actions `.github/workflows/quality.yml` lance ces tests et contrôle la couverture à chaque push et pull request.

## Variables d'environnement

| Variable | Obligatoire | Rôle |
|---|---|---|
| `JWT_SECRET` | oui | secret de signature des jetons (32 caractères minimum) |
| `ENCRYPTION_KEY` | oui | clé AES-256 (64 caractères hexadécimaux) des rubriques médicales ; à conserver |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | oui pour le seed | compte administrateur |
| `SEED_DOCTOR_PASSWORD`, `DEMO_PASSWORD` | non | mots de passe des comptes de démo |
| `TWO_FACTOR_ENABLED` | non | connexion en deux étapes par e-mail (`true` par défaut) |
| `AUTH_RATE_LIMIT` | non | tentatives de connexion autorisées par IP et par 15 min |
| `SMTP_*`, `MAIL_FROM` | non | envoi des e-mails ; vide = e-mails affichés dans les logs de l'API |
| `TWILIO_TEST_*` | non | rappels SMS simulés (identifiants de test Twilio uniquement) |
| `WEB_PORT`, `PUBLIC_URL` | non | port du site et adresse publique (Docker) |

Avant la mise à jour MTD-19 d'une installation existante, arrêter l'ancienne API, sauvegarder MongoDB et renseigner `ENCRYPTION_KEY`. Au démarrage, l'API chiffre les anciennes rubriques médicales et retire les champs en clair.

## API REST

Toutes les routes sont sous `/api` et renvoient du JSON. Principales ressources :

| Ressource | Exemples |
|---|---|
| Authentification | `POST /auth/register`, `POST /auth/login`, `POST /auth/2fa/verify`, mot de passe oublié |
| Disponibilités | `GET /availability/dentists`, `GET /availability/:dentistId/slots`, `PUT /availability/me` |
| Rendez-vous (patient) | `POST /appointments`, `GET /appointments/mine`, `PATCH /appointments/:id`, annulation |
| Agenda (dentiste) | `GET /agenda`, `PATCH /agenda/:id` |
| Dossiers patients | `GET/POST /patients`, `GET/PATCH /patients/:id`, schéma dentaire, rattachement de compte |
| Consultations | compte-rendu d'un rendez-vous, plans de traitement et devis |
| Ordonnances | création, PDF, vérification publique par code |
| Espace patient | `GET /me/dossier`, export PDF |
| Statistiques et rapports | `GET /stats/activity` (dentiste), `GET /reports/specialties` et `/csv` (admin) |
| Stock | fournitures, mouvements, alertes de seuil |

## Sécurité

- Mots de passe hachés (bcrypt), jetons JWT à durée limitée, connexion en deux étapes par e-mail.
- Contrôle d'accès par rôle côté API (middleware `authorize`) et côté front (garde de route).
- Rubriques médicales chiffrées en AES-256-GCM dans MongoDB.
- Validation des entrées (express-validator), en-têtes HTTP de sécurité (Helmet), limitation des tentatives de connexion.
- Conteneur API exécuté par un utilisateur non root, base non exposée.

## Convention Git

Une branche par ticket Jira, avec la clé dans le nom et les commits : `MTD-8-docker`, `MTD-8 ajoute docker-compose`. Chaque branche passe par une pull request relue avant la fusion dans `main`.

## Annexe : docker-compose.yml

```yaml
services:
  mongo:
    image: mongo:7
    restart: unless-stopped
    volumes:
      - mongo-data:/data/db
    healthcheck:
      test: ["CMD", "mongosh", "--quiet", "--eval", "db.adminCommand('ping')"]
      interval: 10s
      timeout: 5s
      retries: 10

  api:
    build: ./backend
    restart: unless-stopped
    env_file: .env
    environment:
      MONGO_URI: mongodb://mongo:27017/meditrack
      PORT: 3000
      FRONTEND_URL: ${PUBLIC_URL:-http://localhost:8080}   # CORS et liens envoyés par email
    depends_on:
      mongo:
        condition: service_healthy
    volumes:
      - uploads:/app/uploads

  web:
    build: ./frontend
    restart: unless-stopped
    ports:
      - "${WEB_PORT:-8080}:80"
    depends_on:
      - api

volumes:
  mongo-data:
  uploads:
```
