# État de reprise · EuroLab 0.2.1

Le bilan par grille est accessible depuis l’accueil et par les liens directs du guide. Les grilles du téléphone sont prioritaires. Le sélecteur conserve l’accès aux sources publiques. Le détail reproduit chaque position, y compris si plusieurs séries contiennent la même grille. Les statistiques agrégées restent dédupliquées. Les calculs et les sélections antérieures sont inchangés.

Les 33 tests Node, le typage strict et la compilation de production ont réussi. Les essais mobiles sur Chrome isolé ont vérifié les deux jeux, la persistance, le mode hors connexion, le passage de la clôture à la publication, la priorité aux grilles locales et la correspondance de chaque position avec le tirage officiel. Les tests à 320 et 393 pixels ne remplacent pas un essai sur iPhone physique.

## Suivi du 26 décembre au soir

La base comprend désormais 2 852 tirages Loto modernes et 2 010 EuroMillions. Les dix sélections Loto originales du 26 ont été comparées à la sortie FDJ. Les prochains résultats permettront le premier contrôle prospectif des cinq suggestions S1. Les 27 tests Node couvrent les deux jeux. Le parcours de clôture et de renouvellement personnel a été rejoué en Chrome isolé à 320 pixels avec une horloge contrôlée. Les contrôles à 393 et 1 440 pixels incluent l’enregistrement et le fonctionnement hors connexion. Aucun iPhone physique utilisé pour ces tests. La publication serveur dépend des archives FDJ et des horaires effectifs de GitHub Actions.

Les bilans sont disponibles dans le registre sous cycles par jeu et par date. Les sélections à venir sont sous suggestions. L’application interroge ces données via le rapport publié sur Pages, sans jeton. L’historique personnel reste dans IndexedDB.

## Livraison initiale

Livraison initiale du 26 décembre 2026. Le dépôt public est [dublinx972-dotcom/eurolab](https://github.com/dublinx972-dotcom/eurolab). L’application est [hébergée sur GitHub Pages](https://dublinx972-dotcom.github.io/eurolab/). La branche main contient le logiciel, les protocoles et les rapports de référence. La branche ledger reçoit les preuves, les bilans et la mémoire des campagnes programmées. Ne pas fusionner ces branches.

## État par phase lors de la livraison initiale

| Phase | Réalisé | Limite ou prochaine vérification |
|---|---|---|
| 1. Architecture | Git, React, TypeScript, Vite, Python, noyau paramétré | Ajouter des jeux via les définitions et règles |
| 2. Données | 17 ZIP FDJ contrôlés, 4 861 tirages principaux, variantes séparées, relecture hors réseau, contrôle du préfixe | 4 novembre 2019 absent, tarifs anciens et jackpots incomplets |
| 3. Mathématiques | Indexation, parcours intégral, tirage sans remise, référence exacte | Mesure sur PC uniquement |
| 4. Réduction | Dix moteurs, classement exhaustif séparable et échantillons jusqu’à un million, paliers configurables | Pas de classement exhaustif glouton M8, pas de VBA M1 |
| 5. Validation | Préfixes stricts, campagnes de 48 tirages, réglage imbriqué des diagnostics Python, Holm, Wilson, synthétique, engagements | Pas de test final indépendant consommé, pas de bilan prospectif réel avant le prochain résultat |
| 6. Interface | PWA sombre française, dix rubriques, IndexedDB, cache, téléchargement JSON, import manuel | Sauvegarde générale exportable, restauration intégrale non disponible |
| 7. Recherche | Analyse planifiée, propositions bornées, modèle de workflow Codex isolé, M0 Champion de chaque jeu | IA désactivée, plafonds nuls, aucune PR automatique ni amélioration du code en production sans revue |
| 8. Automatisation | Pages, validation, avant/après, rattrapage, rapport courant, semaine, mois et synthèse, preuve Loto vérifiée | Un premier tirage réel par jeu reste nécessaire pour contrôler le bilan de bout en bout |
| 9. Performance | Benchmark complet, worker, pause/reprise et contrôle du cache hors connexion | Aucun chiffre pour iOS physique, mémoire RSS du processus uniquement |
| 10. Exploitation | Dépôt et site publics, guide iPhone et documentation technique | Auditer l’usage des données avant redistribution distincte ou commerciale |

## Vérifications faites

- Tests Node sur les deux jeux, 19 réussis. TypeScript strict et build Vite réussis. Réimportation hors réseau des 17 archives par empreinte.
- Parcours vérifié des 158 907 000 combinaisons par visite, sans les allouer ensemble. Mesures détaillées dans BENCHMARKS.json.
- Tests Chrome isolés sur ordinateur, fenêtres 393 × 852 et 1 440 × 960. Simulation, indépendance du sélecteur, statistiques, backtest, pause et reprise, engagement, intégrité, rechargement et nouveau calcul hors connexion, comparaison et laboratoire.
- Étude avancée exécutée et répétée séparément sur les deux jeux. Résultats cohérents avec les diagnostics archivés. Le script Python est relançable, sa date de fin est affichée indépendamment du rapport courant.
- [Premier déploiement](https://github.com/dublinx972-dotcom/eurolab/actions/runs/51957003576), [engagement du 26 décembre](https://github.com/dublinx972-dotcom/eurolab/actions/runs/51957017338) et [redéploiement contrôlé](https://github.com/dublinx972-dotcom/eurolab/actions/runs/51958333462) réussis. Les dix engagements Loto et les 50 grilles ont été recalculés depuis les tirages locaux. Les empreintes de données et de sélection correspondent. Aucun compte de jeu utilisé.

## Reprendre

Lire README.md, AGENTS.md et METHODOLOGY.md. Vérifier git status et les dernières exécutions Actions. Le dernier identifiant de révision se lit par git log et chaque expérience enregistre sa propre référence. Les fichiers de code sont dans apps/mobile, packages, scripts et research. Les livrables scientifiques sont dans reports, experiments, research et sur ledger. Les données générées, le cache ZIP, les dépendances, les plis détaillés et le build ne sont pas inclus dans Git.

Contrôler les premières comparaisons de S1 avec M0 lors des tirages suivants pour chaque jeu. Contrôler le contenu distant de progress, reports et proofs. Confirmer l’absence de double comptage après relance. La liste des autres tâches figure dans ROADMAP.md et NEXT_EXPERIMENTS.md. Conserver les modèles en place tant qu’aucune preuve suffisante ne justifie leur remplacement.
