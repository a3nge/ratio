# Ratio

Ratio est ton organiseur personnel. On l'installe sur l'iPhone comme une application. Cette **phase 1** contient :

- l'accueil, avec le compte à rebours ;
- l'agenda, en vue mois et en vue semaine ;
- les événements, avec le transport et la carte ;
- les catégories ;
- les calendriers abonnés par lien iCal ;
- le lien iCal pour partager ton agenda ;
- les listes : à faire, achats, courses, chansons, ou tout autre type.

La **phase 2** ajoute les menus (midi et dîner, envoi des ingrédients dans les courses) et les voyages (programme relié à l'agenda, réservations, budget, valise, export PDF). La **phase 3** ajoute les notifications (rappels d'événements, réservations à faire, résumé du matin) et les widgets d'écran d'accueil via l'app Scriptable.

**Comment ça marche :**

- le **site** est hébergé gratuitement sur **GitHub Pages** ;
- tes **données** sont stockées sur **Supabase**, avec une connexion par e-mail, mot de passe et code Google Authenticator ;
- deux **fonctions Supabase** s'occupent de l'iCal : `ical-export` crée ton lien de partage, et `ical-sync` lit tes abonnements toutes les 30 minutes.

Compte environ 20 minutes la première fois. Les étapes sont à suivre dans l'ordre.

---

## 1. Créer le projet Supabase

1. Va sur [supabase.com](https://supabase.com), crée un compte, puis clique sur **New project**.
   - Nom : `ratio`.
   - Région : choisis-en une en Europe, par exemple *West EU (Paris)* ou *Central EU (Frankfurt)*.
   - Choisis un mot de passe pour la base de données et garde-le de côté.
2. Une fois le projet prêt, ouvre **SQL Editor** puis **New query**. Copie tout le contenu de `supabase/migrations/001_ratio.sql`, colle-le et clique sur **Run**. Le message attendu est « Success. No rows returned ».
   > Si tu avais exécuté une version plus ancienne de ce fichier et que Ratio affiche « Impossible de charger tes données », exécute aussi `supabase/migrations/004_acces_tables.sql`.
3. Ouvre **Project Settings → API Keys** et note deux valeurs :
   - l'**URL du projet**, de la forme `https://xxxx.supabase.co` ;
   - la **clé publique**, appelée *publishable key* (elle commence par `sb_publishable_`) ou *anon key*.

## 2. Régler la connexion

Ratio se connecte avec un **e-mail et un mot de passe**. Aucun e-mail n'est envoyé, donc tu n'as pas besoin de configurer d'envoi d'e-mails (SMTP).

1. Ouvre **Authentication → Sign In / Providers**, puis **Email**.
2. Désactive **Confirm email** et enregistre. Sans ça, Supabase voudrait envoyer un lien de confirmation par e-mail.
3. Ouvre **SQL Editor → New query**, colle le contenu de `supabase/migrations/003_double_authentification.sql` et clique sur **Run**. Cela rend obligatoire le **code Google Authenticator** : sans lui, tes données restent inaccessibles, même avec ton mot de passe.
4. Plus tard, une fois ton compte créé (étape 6), garde Ratio pour toi seul·e : sur la page de l'étape 1, désactive **Allow new users to sign up**.

> **Double authentification.** Ratio demande ton mot de passe, puis le code à 6 chiffres de Google Authenticator. La double authentification de Supabase est gratuite et activée par défaut : il n'y a rien à régler dans Supabase en dehors du fichier SQL ci-dessus.
>
> **Téléphone perdu ou Google Authenticator effacé ?** Dans **SQL Editor**, exécute `delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'TON-EMAIL');`. À la connexion suivante, Ratio te proposera de configurer Google Authenticator à nouveau.
>
> **Mot de passe oublié ?** Garde-le dans le trousseau de l'iPhone, qui le propose automatiquement : il n'y a pas de récupération par e-mail.

## 2 bis. Ajouter les menus et les voyages (phase 2)

Dans **SQL Editor → New query**, colle le contenu de `supabase/migrations/005_phase2.sql` et clique sur **Run**. Sans cette étape, les écrans Menus et Voyages ne peuvent pas enregistrer.

## 2 ter. Prix des listes et ligne de bus / car

Dans **SQL Editor → New query**, colle `supabase/migrations/007_listes_prix_ligne.sql` et clique sur **Run**. Sans cette étape, les prix des éléments de liste et la ligne d'un bus ou d'un car ne peuvent pas s'enregistrer.

## 2 quater. Catégories et lieu sur la carte

Dans **SQL Editor → New query**, colle `supabase/migrations/008_categories_lieu.sql` et clique sur **Run**. Ce fichier :
- règle les catégories sur **Perso**, **Rendez-vous** et **Travail** (plus « Aucune ») ;
- supprime les anciennes catégories Voyage et Santé : leurs événements passent en « Aucune » ;
- ajoute la position sur la carte du lieu d'un événement.

## 2 quinquies. Horaires des transports

Dans **SQL Editor → New query**, colle `supabase/migrations/009_horaires_transport.sql` et clique sur **Run**. Ce fichier ajoute les heures de départ et d'arrivée d'un transport, indépendantes du début et de la fin de l'événement.

## 2 sexies. Trajets à étapes (aller et retour)

Dans **SQL Editor → New query**, colle `supabase/migrations/010_trajets_etapes.sql` et clique sur **Run**. Ce fichier permet de découper le transport d'un événement en un trajet aller et un trajet retour, chacun avec plusieurs étapes (train puis bus, voiture puis avion…). Les transports déjà saisis deviennent la première étape de l'aller. Redéploie ensuite la fonction `ical-export` (même code que dans `supabase/functions/ical-export/index.ts`) pour que les étapes apparaissent dans le calendrier partagé.

## 2 septies. Listes et voyages

Dans **SQL Editor → New query**, colle `supabase/migrations/011_listes_voyages.sql` et clique sur **Run**. Ce fichier ajoute le temps d'exécution et la date limite des tâches, l'adresse des logements et activités, la position de la destination d'un voyage, et les transports de voyage en étapes aller / retour (les anciens vols, trains et bus sont convertis).

## 2 octies. Sous-tâches

Dans **SQL Editor → New query**, colle `supabase/migrations/012_sous_taches.sql` et clique sur **Run**. Ce fichier permet d'ajouter des sous-tâches aux tâches d'une liste, avec un ordre d'exécution facultatif.

## 2 nonies. Couvertures et liens

Dans **SQL Editor → New query**, colle `supabase/migrations/013_couvertures_liens.sql` et clique sur **Run**. Ce fichier ajoute la photo de couverture et le lien (site web ou e-mail) des éléments de liste.

## 2 decies. Sous-catégories de l'agenda

Dans **SQL Editor → New query**, colle `supabase/migrations/014_sous_categories.sql` et clique sur **Run**. Les sous-catégories (ex. Travail → Réunions) se créent ensuite dans **Agenda → Calendriers → Catégories**.

## 3. Créer les deux fonctions iCal

Fais ces manipulations deux fois : une fois pour `ical-export`, une fois pour `ical-sync`.

1. Ouvre **Edge Functions → Deploy a new function → Via Editor**.
2. Donne exactement le nom `ical-export` (puis `ical-sync`).
3. Efface le code d'exemple, puis colle le contenu du fichier correspondant : `supabase/functions/ical-export/index.ts` (puis `supabase/functions/ical-sync/index.ts`).
4. Clique sur **Deploy function**.
5. Dans les détails de la fonction, désactive **Verify JWT** (ou *Enforce JWT verification*).
   - Pour `ical-export`, c'est nécessaire parce que le calendrier de ton téléphone ne peut pas se connecter : c'est le jeton secret du lien qui sert de protection.
   - Pour `ical-sync`, c'est la fonction elle-même qui vérifie qui l'appelle.

Il faut ensuite un **secret** pour la synchronisation automatique :

1. Ouvre **Edge Functions → Secrets** et ajoute `CRON_SECRET`.
2. Comme valeur, mets une longue suite de caractères au hasard, par exemple tirée d'un générateur de mots de passe, et garde-la de côté.

## 4. Activer la synchronisation toutes les 30 minutes

1. Ouvre **SQL Editor → New query** et colle le contenu de `supabase/migrations/002_cron_ical.sql`.
2. Remplace `VOTRE-PROJET` par l'identifiant de ton projet (le `xxxx` de l'URL) et `VOTRE-SECRET` par la valeur de `CRON_SECRET`.
3. Clique sur **Run**.

## 4 bis. Notifications et widgets (phase 3)

1. **Deux nouvelles fonctions**, à créer comme à l'étape 3, avec **Verify JWT désactivé** :
   - `push` : colle le contenu de `supabase/functions/push/index.ts` ;
   - `widget` : colle le contenu de `supabase/functions/widget/index.ts`.
2. **SQL** : dans **SQL Editor → New query**, colle `supabase/migrations/006_phase3.sql`. Remplace en bas `VOTRE-PROJET` et `VOTRE-SECRET` (le même `CRON_SECRET`), puis clique sur **Run**. Une tâche vérifie alors les rappels chaque minute.
3. **Dans Ratio**, sur l'iPhone, ouvre l'app installée (pas Safari), puis l'icône d'engrenage sur l'accueil (**Réglages**) :
   - **Activer les notifications**, puis **Tester** ;
   - **Widgets** : installe l'app gratuite *Scriptable*, touche **Copier le script**, colle-le dans Scriptable (bouton **+**) sous le nom « Ratio ». Ajoute ensuite un widget Scriptable sur l'écran d'accueil et choisis un paramètre (`agenda`, `journee`, `rebours`, `courses`, `liste:Nom`, `calendrier:Nom`).

> Les clés de chiffrement des notifications sont créées automatiquement au premier appel de la fonction `push`. Il n'y a rien à générer.

## 4 ter. Comptes bancaires (Enable Banking, lecture seule)

Ratio lit tes soldes et tes opérations via **Enable Banking**, un intermédiaire agréé (open banking européen). Gratuit en usage personnel. Aucune opération ne peut être faite depuis Ratio.

**A. Enable Banking (sur un ordinateur)**
1. Crée un compte sur [enablebanking.com](https://enablebanking.com/cp) et connecte-toi au **Control Panel**.
2. **API applications → Add a new application** :
   - Environment : **Production** ;
   - Application name : `Ratio` ;
   - Allowed redirect URLs : `https://a3nge.github.io/ratio/` (exactement, avec la barre finale) ;
   - Description, e-mail, conditions : ce que tu veux (usage personnel).
   Choisis **Generate private key in the browser** : un fichier `.pem` se télécharge. Son nom (sans `.pem`) est l'**identifiant de l'application**. Garde ce fichier pour toi.
3. Sur la fiche de l'application, clique sur **Activate by linking accounts**, choisis **Crédit Agricole** (ta caisse régionale) puis valide dans Ma Banque ; recommence avec **Revolut**. Seuls les comptes liés ici seront lisibles (mode gratuit « restricted »).

**B. Supabase**
1. **SQL** : dans **SQL Editor → New query**, colle `supabase/migrations/015_comptes_bancaires.sql`. En bas, remplace `VOTRE-PROJET` et `VOTRE-SECRET` (le même `CRON_SECRET` que pour l'iCal), puis **Run**. Les comptes s'actualisent ensuite 4 fois par jour.
2. **Fonction** : **Edge Functions → Deploy a new function → Via Editor**, nom `bank`, colle `supabase/functions/bank/index.ts`, **Deploy**, puis désactive **Verify JWT**.
3. **Secrets** (**Edge Functions → Secrets**) :
   - `ENABLEBANKING_APPLICATION_ID` : l'identifiant de l'application (le nom du fichier `.pem`) ;
   - `ENABLEBANKING_PRIVATE_KEY` : tout le contenu du fichier `.pem` (ouvre-le avec TextEdit et colle tout, lignes `-----BEGIN…` et `-----END…` comprises).

**C. Dans Ratio** : sur l'accueil, touche **Connecter ma banque**, choisis ta banque et valide dans son application. L'onglet **Menus** devient **Comptes** (les menus restent sur l'accueil). L'accès se renouvelle au plus tous les 180 jours : Ratio te propose « Renouveler » quand l'échéance approche.

**D. Charges et prévisions** : dans **SQL Editor → New query**, colle `supabase/migrations/016_charges_previsions.sql` et clique sur **Run**. Il permet de corriger ou d'ajouter des charges régulières et de prévoir des dépenses (hypothèses).

**E. Plan du mois** : dans **SQL Editor → New query**, colle `supabase/migrations/017_plan_du_mois.sql` et clique sur **Run**. Il active l'espace **Plan** des Comptes (brouillon par blocs, validation, suivi et alertes).

**F. Routines** : dans **SQL Editor → New query**, colle `supabase/migrations/018_routines.sql` et clique sur **Run**. Il active l'outil **Routines** (produits avec photo et prix, étapes avec ou sans produit, suivi du jour, rachats à prévoir).

**G. Journée** : colle `supabase/migrations/019_journee.sql` dans **SQL Editor → New query** puis **Run** (tâches de la journée, actions par défaut, personnes). Pour le widget `journee`, remplace aussi le code de la fonction **widget** par la nouvelle version de `supabase/functions/widget/index.ts` (Edge Functions → widget → Code → Deploy), puis recopie le script Scriptable depuis Réglages → Widgets.

**H. Accueil, couleurs, menus et calendriers partagés** : colle `supabase/migrations/020_preferences_menus_calendriers.sql` dans **SQL Editor → New query** puis **Run** (préférences de l'accueil et couleurs enregistrées, menus de la semaine sans jour, calendriers sans doublons). Remplace aussi le code de la fonction **ical-sync** par la nouvelle version de `supabase/functions/ical-sync/index.ts` (Edge Functions → ical-sync → Code → Deploy).

**I. Listes partagées** : colle `supabase/migrations/021_listes_partagees.sql` dans **SQL Editor → New query** puis **Run**. Sur une liste, le bouton des personnes permet ensuite d'inviter quelqu'un qui a un compte Ratio, par son adresse e-mail ; les changements s'affichent chez vous deux en direct.

**J. Temps de préparation des menus** : colle `supabase/migrations/022_menus_semaines.sql` dans **SQL Editor → New query** puis **Run**.

**K. Activités « à caser » et libellés bancaires** : colle `supabase/migrations/023_journee_a_caser.sql` dans **SQL Editor → New query** puis **Run** (activités sans jour dans la Journée). Remplace aussi le code de la fonction **bank** par la nouvelle version de `supabase/functions/bank/index.ts` (Edge Functions → bank → Code → Deploy) : les libellés, catégories et notes modifiés sur une opération « à venir » sont gardés quand la banque la comptabilise.

**L. Collaboration** (après l'étape I) : colle `supabase/migrations/024_collaboration.sql` dans **SQL Editor → New query** puis **Run**. Active : profil (nom, pronoms, couleur, photo) dans Réglages, voyages et semaines de menus partagés, nombre de personnes et catégories des repas, catégories d'actions dans la Journée.

**M. Frais partagés, valises et activités de voyage** : colle `supabase/migrations/025_voyages_partage_budget.sql` dans **SQL Editor → New query** puis **Run**. Active : « payé par / pour qui » et « qui doit quoi » dans le budget d'un voyage, une valise par personne, l'affichage ou non d'une activité dans l'agenda, et les coordonnées OpenStreetMap du lieu d'une tâche de la Journée.

**N. Répétitions et icônes** : colle `supabase/migrations/026_recurrences_icones.sql` dans **SQL Editor → New query** puis **Run** (événements répétés, icônes des listes). Remplace aussi le code de la fonction **ical-export** par `supabase/functions/ical-export/index.ts` (Deploy) pour que les répétitions passent dans le calendrier de ton iPhone.

**O. Menus d'un voyage partagé** : colle `supabase/migrations/027_menus_voyage.sql` dans **SQL Editor → New query** puis **Run** (à faire après l'étape L). Les personnes d'un voyage peuvent alors voir et modifier ses repas.

**P. Journée reliée et partagée, nouveaux widgets** : colle `supabase/migrations/028_journee_liens_partage.sql` dans **SQL Editor → New query** puis **Run** (après l'étape L) : activité reliée à un repas ou à un soin, Journée partagée activité par activité. Remplace ensuite le code de la fonction **widget** par la nouvelle version de `supabase/functions/widget/index.ts` (Edge Functions → widget → Code → Deploy) et recopie le script Scriptable depuis Réglages → Widgets, pour les paramètres `semaine` (agenda horizontal) et `frise` (Journée verticale).

**Q. Ménage** : colle `supabase/migrations/029_menage.sql` dans **SQL Editor → New query** puis **Run**. L'outil Ménage (foyer, pièces, tâches récurrentes, échanges) fonctionne ensuite, avec les invitations par e-mail.

**R. Produits d'entretien** : colle `supabase/migrations/030_menage_produits.sql` dans **SQL Editor → New query** puis **Run** (après l'étape Q).

**S. Odeur des produits** : colle `supabase/migrations/031_produits_odeur.sql` dans **SQL Editor → New query** puis **Run** (après l'étape R).

**T. Bénéficiaires** : colle `supabase/migrations/032_beneficiaires.sql` dans **SQL Editor → New query** puis **Run**. Tes RIB sont ensuite enregistrés dans Comptes → Bénéficiaires.

**U. RIB, cartes et événements masqués** : colle `supabase/migrations/033_mes_rib_cartes.sql` dans **SQL Editor → New query** puis **Run** (après l'étape T). Peut être relancée sans risque.

**V. iCal partagé** : remplace le code de la fonction **ical-export** par la nouvelle version de `supabase/functions/ical-export/index.ts`, puis **Deploy** : les événements marqués « Masquer du lien iCal partagé » disparaissent du lien (ou n'y apparaissent que comme « Occupé »).

**W. Dépenses partagées et remboursements** : colle `supabase/migrations/034_partage_remboursements.sql` dans **SQL Editor → New query** puis **Run** (après l'étape U). Peut être relancée sans risque.

**X. Magasin des dépenses partagées** : colle `supabase/migrations/035_partage_magasin.sql` dans **SQL Editor → New query** puis **Run** (après l'étape W).

**Y. Photos de profil partout** : colle `supabase/migrations/036_photos_partout.sql` dans **SQL Editor → New query** puis **Run** (après les étapes Q et W) : les membres du foyer et des groupes de dépenses partagées voient la photo des autres.

**Z. Nouvelles notifications** : remplace le code de la fonction **push** par la nouvelle version de `supabase/functions/push/index.ts`, puis **Deploy**. Aucune migration : les réglages sont enregistrés dans les préférences du profil.

## 5. Mettre le site en ligne sur GitHub Pages

1. Crée un compte sur [github.com](https://github.com), puis un **nouveau dépôt** nommé `ratio`.
   - Choisis **Public** : GitHub Pages est gratuit pour les dépôts publics.
   - Seul le code est public. Tes données restent dans Supabase, protégées par ta connexion.
2. Envoie tous les fichiers de ce dossier dans le dépôt. Deux façons de faire :
   - avec **GitHub Desktop** : *Add existing repository*, puis *Publish* ;
   - ou sur le site : **Add file → Upload files**, puis fais glisser le contenu du dossier. Attention, le dossier `.github` est caché sur Mac. Dans le Finder, appuie sur `Cmd + Maj + .` pour l'afficher, et n'oublie pas de l'envoyer.
3. Dans le dépôt, ouvre **Settings → Secrets and variables → Actions → onglet Variables → New repository variable** et crée deux variables :
   - `VITE_SUPABASE_URL` = l'URL du projet ;
   - `VITE_SUPABASE_ANON_KEY` = la clé publique.
4. Ouvre **Settings → Pages**. Dans **Source**, choisis **GitHub Actions**.
5. Ouvre l'onglet **Actions** et lance le workflow « Publier Ratio sur GitHub Pages » avec **Run workflow**. Il tourne aussi tout seul à chaque mise à jour.
6. Après une ou deux minutes, le site est en ligne à l'adresse `https://TON-PSEUDO.github.io/ratio/`.

## 6. Installer Ratio sur l'iPhone

1. Ouvre l'adresse dans **Safari**.
2. Touche le bouton **Partager**, puis **Sur l'écran d'accueil**, puis **Ajouter**.
3. Ouvre Ratio depuis l'icône, choisis **Créer mon compte** et saisis ton e-mail et un mot de passe.
4. Ratio te guide ensuite pour ajouter ton compte dans **Google Authenticator** :
   - le plus simple : le bouton **Ouvrir dans Google Authenticator** ;
   - sinon : dans Google Authenticator, **+** puis **Saisir une clé de configuration**, et colle la clé affichée par Ratio.

   Saisis ensuite le code à 6 chiffres. Aux connexions suivantes, Ratio demandera le mot de passe puis le code.
5. Pense ensuite à fermer les inscriptions (étape 2.4).

---

## Utilisation

- **Partager ton agenda** : va dans *Agenda*, touche l'icône de calques (Calendriers), puis **Copier le lien**. Ce lien `webcal://` s'ajoute dans Calendrier sur iPhone ou Mac, ou dans Google Agenda (*À partir de l'URL*), et suit tes mises à jour. Garde-le pour les personnes de confiance : toute personne qui a le lien voit ton calendrier Ratio.
- **T'abonner à un autre calendrier** (travail, école, sport…) : dans *Calendriers*, colle son lien iCal. Il apparaît comme un calendrier à part, que tu peux renommer, masquer avec l'œil, ou proposer en widget avec le carré.
  - Les événements de ces calendriers sont en lecture seule : on les modifie à la source.
  - Ce sont tes propres événements Ratio qui sont partagés par ton lien, pas ceux de tes abonnements.
- **Compte à rebours** : dans un événement, active « Compte à rebours sur l'accueil ».
- **Transport** : choisis un mode, puis cherche le départ et l'arrivée. Les lieux viennent d'OpenStreetMap. La durée affichée est une estimation à partir de la distance à vol d'oiseau.

## Tester sur un ordinateur (facultatif)

```bash
npm install
npm run dev
```

Sans fichier `.env.local`, Ratio s'ouvre en **mode démo**, avec des données d'exemple qui restent dans le navigateur. Pour te connecter à Supabase pendant ce test, copie `.env.example` en `.env.local` et remplis les deux valeurs.

## Structure

```
src/
  screens/      écrans (Accueil, Agenda, Événement, Catégories, Calendriers, Listes…)
  components/   éléments partagés (icônes, grain, carte, champ de lieu)
  lib/          données (Supabase ou démo), dates, couleurs, logique des événements
supabase/
  migrations/   SQL à exécuter dans Supabase
  functions/    ical-export, ical-sync, push (notifications), widget (données des widgets)
public/         icônes, manifeste de l'application, service worker (hors connexion)
.github/        publication automatique sur GitHub Pages
```
