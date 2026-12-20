# Suivi séances (muscu / Hyrox)

PWA offline-first : React + TypeScript + Vite + Tailwind + Dexie (IndexedDB).

## Lancer
    npm install
    npm run dev      # développement (accessible depuis le téléphone sur le même Wi-Fi)
    npm test         # tests du modèle de données
    npm run build    # build de prod dans dist/

## Mettre en ligne (pour l'installer sur Android)
Glisse le dossier `dist/` sur https://app.netlify.com/drop (ou Vercel / GitHub Pages),
ouvre l'URL dans Chrome Android, puis menu ⋮ > « Installer l'application ».

## Structure
- `src/lib/types.ts`   : Famille / Mouvement / champs / équipements
- `src/lib/catalog.ts` : catalogue de départ (modifiable dans l'app)
- `src/lib/db.ts`      : base locale, export/import JSON, suppression logique (prêt pour la sync)

## Séances (v2)
- Blocs : Séries (1 exercice × N séries), Circuit (N tours), AMRAP (durée).
- Cibles : valeur fixe, ou formule `variable × k + écart` (ex. allure de course + 5 s, 2 × poids de corps).
- « Références » : tes valeurs perso (poids de corps, allures de course…). Changer une référence met à jour toutes les séances.
- « Max reps sur une durée » : la consigne est un temps au lieu d'un nombre de reps.

## Faire une séance (v3)
- « ▶ Démarrer » génère les étapes (1 par série / tour ; 1 pour un AMRAP) avec les cibles calculées et figées.
- Chaque étape est pré-remplie avec le prévu : tu corriges seulement ce qui change (reps, charge, distance, temps, allure), ressenti 1-10, commentaire.
- Rameur / ski : distance, temps et allure sont liés — deux saisies donnent la troisième (marquée « calculé »).
- « Dernière fois » : résultat de la même série à la séance précédente ; la charge est reprise si le coach n'en impose pas.
- Sauvegarde automatique : on peut quitter l'app et reprendre (bandeau « Séance en cours »).
- Onglet Historique : séances terminées, détail par étape.

## Progression (v4)
- Onglet « Progression » : par mouvement (filtre par famille, mini-courbe, dernier résultat et variation) ou par séance.
- Fiche mouvement : courbe au fil des séances (touche un point pour lire la valeur), métriques (allure, charge max, 1RM estimé, volume, reps…), filtre par équipement, bascule entre mouvements de la même famille, détail série par série.
- Pendant la création d'une séance : « Historique récent » dans l'éditeur d'exercice + repère de charge (basé sur les reps prévues réussies et le ressenti — simple repère, pas une consigne).
- Pendant la séance : « Voir l'évolution » sur chaque étape.
- Le catalogue de mouvements et les références sont dans ⚙ (paramètres).
