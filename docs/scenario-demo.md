# Scénario de démo — MediTrack

Durée : 10 à 12 minutes. Le scénario suit le parcours d'un patient, de la prise de rendez-vous à l'ordonnance, puis montre le pilotage du cabinet.

## Préparation (avant la séance)

```bash
cp .env.example .env     # JWT_SECRET, ENCRYPTION_KEY, ADMIN_PASSWORD, SEED_DOCTOR_PASSWORD, DEMO_PASSWORD
                         # TWO_FACTOR_ENABLED=false pour ne pas dépendre des e-mails pendant la démo
docker compose up -d --build
docker compose exec api npm run seed
docker compose exec api npm run seed:demo
```

Vérifier que `docker compose ps` affiche `mongo` et `api` en état *healthy*, puis ouvrir http://localhost:8080.
Ouvrir deux fenêtres : une fenêtre normale (personnel du cabinet) et une fenêtre de navigation privée (patient).
Garder le tableau Jira (sprint 4 et burndown) ouvert dans un onglet.

Comptes : voir le tableau « Données et comptes de démo » du [README](../README.md).

## Déroulé

| # | Qui | Action | Ce qu'on montre |
|---|---|---|---|
| 1 | — | `docker compose ps` dans le terminal | les 3 conteneurs, les healthchecks |
| 2 | Visiteur | Page d'accueil, section « Prendre rendez-vous » | réservation en ligne réservée aux comptes patients |
| 3 | Visiteur | « Créer mon compte patient » : Karim Mansouri, karim.mansouri@example.com | validation du formulaire, compte créé |
| 4 | Dentiste (Dr Tarik) | Patients → « Nouveau dossier » : Karim Mansouri, né le 14/03/1992, allergie Pénicilline | numéro de dossier attribué (P-0000xx), bandeau d'allergie |
| 5 | Dentiste | Onglet « Identité et contact » → rattacher le compte karim.mansouri@example.com | le patient voit désormais son dossier en ligne |
| 6 | Patient (Karim) | Mon espace → « Prendre rendez-vous » : Dr Tarik, choisir un créneau, motif « Contrôle » | créneaux libres en temps réel, confirmation immédiate, e-mail de confirmation |
| 7 | Dentiste | Mon agenda (semaine) | le rendez-vous de Karim apparaît ; déplacer un rendez-vous par glisser-déposer |
| 8 | Dentiste | Rendez-vous passé d'Omar Bennani (« Détartrage ») → « Compte-rendu » | motif pré-rempli, diagnostic obligatoire, enregistrement dans le dossier |
| 9 | Dentiste | Dossier d'Omar → Ordonnances → « Nouvelle ordonnance » → Télécharger en PDF | PDF signé avec QR code ; scanner ou ouvrir le lien de vérification |
| 10 | Dentiste | Dossier de Sara Alaoui → Schéma dentaire, Plans et devis | états des dents, plan accepté de 7 800 MAD |
| 11 | Dentiste | Tableau de bord | rendez-vous, consultations, taux d'annulation, graphique par semaine ou par mois |
| 12 | Assistante | Stock | alerte « 2 fournitures sous le seuil minimal », entrée de stock |
| 13 | Patient (Sara) | Mon espace | rendez-vous à venir, annuler ou déplacer, dossier en lecture seule, export PDF |
| 14 | — | Jira | backlog, sprint 4 terminé, burndown ; GitHub Actions (tests et couverture) |

## Points d'attention

- Les rendez-vous de démo sont placés autour de la date du seed : relancer `npm run seed:demo` sur une base vide la veille de la démo pour avoir des rendez-vous à venir.
- Le compte-rendu ne se saisit qu'une fois le rendez-vous commencé : utiliser un rendez-vous passé (étape 8).
- Après 10 essais de connexion ratés en 15 minutes, l'API bloque l'adresse IP : augmenter `AUTH_RATE_LIMIT` dans `.env` pour la séance si besoin.
- En cas de problème : `docker compose logs api` affiche les erreurs et les e-mails simulés.
