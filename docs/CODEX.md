# Agent Codex facultatif

## État livré

La recherche statistique et le suivi programmé fonctionnent indépendamment de Codex. L’agent payant n’a reçu aucune clé et n’a fait l’objet d’aucun appel. Le workflow existe mais les conditions d’entrée sont fermées. La page Laboratoire reflète la configuration initiale du dépôt. Elle ne modifie aucun secret et ne pilote pas GitHub.

La [documentation officielle de l’action Codex](https://developers.openai.com/codex/github-action/) décrit son intégration aux workflows. L’[authentification](https://developers.openai.com/codex/auth/) par clé utilise les tarifs API. La [facturation de la plateforme](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform) est distincte de l’abonnement ChatGPT. Consulter [la tarification applicable](https://openai.com/api/pricing/) avant toute activation. Le coût dépend du modèle et des jetons réellement consommés. Le modèle de la conversation qui a créé le projet ne fixe pas le modèle d’un futur job.

## Conditions d’activation à faire valider par le propriétaire

1. Définir un budget global et un plafond pour chaque jeu, avec une date de fin. Maintenir les plafonds à zéro sans approbation explicite. Configurer une passerelle API HTTPS de confiance, compatible Responses, appliquant des plafonds durs avant transmission, une journalisation des coûts et un arrêt en cas d’erreurs répétées. Ce service externe n’est pas fourni. Un simple seuil d’alerte n’est pas un plafond dur.
2. Isoler la clé de la passerelle dans le secret d’environnement EUROLAB_RESEARCH_KEY de recherche-controlee. Limiter cet environnement à main et exiger une revue humaine. Définir EUROLAB_BUDGET_GATEWAY avec l’URL complète de l’endpoint de cette passerelle. Ne pas y copier une clé personnelle de session ChatGPT.
3. Soumettre une modification de research/shared/limits.json à la revue. Les deux plafonds doivent rester sous le plafond total. Le workflow limite à une hypothèse et un essai par jeu. Les jobs ont un temps maximal. Le garde-fou financier effectif relève de la passerelle. Le workflow refuse de démarrer sans la configuration prévue.
4. Mettre la variable de dépôt EUROLAB_CODEX à 1 uniquement après audit. Commencer par un déclenchement manuel. Les exécutions programmées réussies du laboratoire sont aussi éligibles. La supervision et la déduplication inter-exécutions des dépenses doivent être assurées en amont. Pour couper immédiatement les nouveaux départs, ramener la variable à 0, désactiver le workflow, annuler les tâches en cours et révoquer la clé si nécessaire.
5. Les propositions restent des données JSON bornées. L’action Codex utilise la lecture seule et la suppression de sudo. Le job suivant, sans clé, teste des polynômes simples de caractéristiques autorisées sur chaque jeu séparément. Il ne lance jamais du code arbitraire généré. La mise au point de familles entièrement nouvelles demande une branche et une revue de code humaines.
6. La création éventuelle de PR brouillon est verrouillée par deux indicateurs, EUROLAB_PR et openPullRequest. Elle suppose aussi que l’administrateur autorise GitHub Actions à proposer une PR. Ces autorisations n’ont pas été élargies. Les résultats restent téléchargeables comme artefacts si cette fonction est désactivée. La promotion du Champion reste manuelle.

Le workflow payant, la passerelle et la création de PR n’ont pas été testés en production. Le validateur de propositions est couvert par des tests locaux. La campagne gratuite n’est pas tributaire de ce service.
