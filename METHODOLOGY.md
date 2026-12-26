# Méthodologie scientifique, version 0.1.0

## Hypothèse nulle et univers

Sous uniformité et indépendance temporelle, chaque grille complète a la même probabilité. Les deux espaces valent C(50,5) × C(12,2) et C(49,5) × 10. Les anciens formats de l’EuroMillions remplacent 12 par 9 ou 11. Pour K grilles distinctes de l’espace complet de taille N, la conservation exacte attendue est K/N. Avec Q quintets distincts, la conservation des cinq numéros est Q/C(n,5). Le même raisonnement s’applique aux compléments distincts. La loi du nombre de correspondances pour une grille fixée est hypergéométrique. Les numéros d’un tirage ne sont pas indépendants entre eux.

Pour 50 000 grilles complètes distinctes, la probabilité d’observer le quintet gagnant au moins une fois est 1 − C(N−B,K)/C(N,K), B étant le nombre de compléments. Pour 50 000 quintets tous différents, elle vaut 50 000 / 2 118 760. Ces deux conventions conduisent respectivement à 2,333 % et 2,360 % au format EuroMillions actuel. Le chiffre historique de 46 / 1 950 est compatible avec ces ordres de grandeur. Les données de l’ancien projet ne permettent pas de contrôler ses doublons, son tri ni ses règles exactes.

## Moteurs et objectifs

| Identifiant | Méthode | Limite principale |
|---|---|---|
| M0 | Fisher–Yates partiel, entiers pseudo-aléatoires par rejet, sans remise | Témoin permanent, aucun apprentissage |
| M1 | Suspendu jusqu’à réception des macros | Aucune reconstitution spéculative |
| M2 | Somme centrée réduite et parité | Un profil central n’accroît pas la probabilité d’une grille |
| M3 | Fréquences standardisées et retard plafonné | Sensible à la période |
| M4 | Somme normalisée des cooccurrences de paires | Dépendances structurelles |
| M5 | Profil M2, fréquence pondérée à 0,18, pénalité de 0,3 par suite | Coefficients exploratoires |
| M6 | Régression logistique en ligne sur fréquences passées et retards | Modèle marginal, indépendance entre numéros non postulée pour le test |
| M7 | Profil 50 %, popularité supposée 30 %, paires 20 % | Compromis de scores, aucun rendement garanti |
| M8 | Couverture gloutonne sur au plus 2 048 choix par étape, nouveau numéro +3, nouvelle paire +1, complément +2 | Optimum global non garanti |
| M9 | Moins de numéros ≤ 31 et moins de suites | Pas de données de mises individuelles, partage hypothétique |
| M10 | Mélange adaptatif de fréquence et paires en fonction de l’erreur passée | Pondération expérimentale |

Les fenêtres initiales de 104 et 156 tirages sont des conventions proches d’une année, sans prétention d’optimalité. Les caractéristiques et les graines sont propres au jeu. Les coefficients fixes constituent des hypothèses à valider séparément. Pas de transfert de poids appris entre jeux. Les stratégies sont comparées sur le même tirage et le même échantillon de départ. Le classement exhaustif est séparé du protocole par échantillon. Pour un score additif entre quintet et complément, seuls les K meilleurs quintets sont nécessaires pour récupérer K grilles maximales. Les ex æquo suivent un ordre déterministe. Le benchmark complet visite aussi chaque paire d’indices. Ces deux calculs n’ont pas le même coût.

## Dévoilement chronologique

Le noyau reçoit exclusivement le préfixe strictement antérieur et la date connue. Une incohérence d’ordre ou un doublon interrompt l’entraînement. Les versions de format distinctes ne partagent pas l’apprentissage. Un premier tirage de format peut avoir une fenêtre vide. La graine dérivée de la date est commune à tous les modèles du jeu. La sélection des grilles est terminée avant l’évaluation. La meilleure grille finale est identifiée après révélation parmi les grilles déjà sélectionnées. La meilleure candidate brute priorise les numéros puis les compléments. Son rang ne constitue pas un résultat de jeu.

L’intervalle de Wilson à 95 % est descriptif. La queue supérieure de Poisson-binomiale utilise les probabilités propres aux tirages. Pour la grille exacte finale, Holm corrige entre moteurs au sein de chaque comparaison planifiée. Les paliers partiels, les proportions adaptatives et les recherches répétées ne sont pas des tests confirmatoires. En particulier, conditionner sur tous les volumes de couverture choisis de façon adaptative peut changer l’interprétation du test marginal. Les plages réutilisées restent exploratoires.

## Expérience Python

Les données du format actuel sont étudiées séparément. La statistique de Pearson et le maximum des fréquences sont calibrés par 499 tirages de séries uniformes sans remise. Une recherche de rupture par divergence de Jensen–Shannon utilise le maximum sur les coupures, recalibré par permutation. Les paires et l’information mutuelle sont descriptives. Les fréquences postérieures utilisent un a priori bêta de masse 10 centré sur k/n. PCA, k-means et forêt d’isolement n’établissent aucun biais physique.

Trois blocs extérieurs de 40 tirages testent des prédicteurs d’un seul quintet. Le réglage utilise 80 tirages de validation interne avant chaque bloc. Les caractéristiques connues à chaque date sont mises à jour sans accès au futur. Les modèles incluent logistique, forêt aléatoire, boosting, ensemble et optimisation des poids par génération génétique et processus gaussien. Un front de Pareto descriptif compare moyenne et dispersion. Bootstrap par blocs de dix, 2 000 répétitions. L’étude n’a pas de test final indépendant et ne mesure aucune rentabilité.

## Prospective et règles d’arrêt

La campagne de référence fixe cinq grilles par moteur, K = 10 000 et la graine datée. L’engagement publié doit être vérifié par GitHub avant 20 h 15 à Paris, avec un seul commit d’ajout à son chemin, historique concordant et empreintes intactes. Les preuves locales sont exclues. Aucune conclusion intermédiaire confirmatoire. Première revue descriptive après 100 tirages valides distincts par jeu et par version. Aucune promotion automatique. Une nouvelle hypothèse exige un protocole enregistré sur une série ultérieure indépendante, une taille justifiée par sa puissance, et une correction sur la famille complète. Les consultations quotidiennes ne permettent pas d’arrêter tôt sur un succès. Pour cinq grilles par tirage, même 100 essais apportent une puissance infime sur le jackpot.

Les études de gains utilisent les rapports réellement publiés, sans modéliser le nouveau partage d’une cagnotte. Tout rapport incertain ou tarif historique non établi produit une valeur manquante. Les résultats n’autorisent aucune décision financière.

## Suggestions et bilans par tirage

Le [protocole S1](experiments/shared/suggestions-v1.md) fixe le rôle des propositions exploratoires. Dix moteurs classent un même lot de 10 000 grilles. Le calcul conserve au plus cinq sorties de chaque moteur, puis élimine les doublons. Chaque nouveau numéro principal couvert vaut deux points et chaque complément supplémentaire un point. La priorité de couverture est multipliée par dix. À cette valeur s’ajoutent la fréquence relative moyenne, plafonnée à deux, et un petit ajustement descriptif. La fréquence d’une boule est rapportée à la fréquence attendue sous uniformité sur 104 tirages EuroMillions ou 156 tirages Loto du format en vigueur.

Sur au plus vingt dates, le calcul prend pour chaque moteur la somme des écarts entre sa moyenne de bons numéros et 25 divisé par la taille de l’urne principale. Il divise cette somme par vingt plus le nombre de dates observées. Les grilles proposées par plusieurs moteurs reçoivent la moyenne de leurs ajustements. Les grilles S1 sont rattachées à leurs moteurs d’origine, sans double comptage par moteur et par date. Le registre conserve les grilles jouées en simulation, les distributions de correspondances, la couverture observée, la comparaison à M0 et les montants fictifs. L’absence de sélection est distincte d’un résultat nul.

La version personnalisée ajoute les grilles datées du navigateur à ce calcul local. Une simulation locale reste déclarative. Les empreintes des séries S1 et des engagements sont revérifiées. Seules les séries publiques horodatées sur GitHub alimentent le bilan public. Au-delà des sorties disponibles, le calcul personnel complète les candidats par échantillonnage uniforme. L’historique des résultats ne confère aucun avantage démontré.
