# Sécurité et maîtrise des coûts

EuroLab traite des tirages publics. Les simulations et ajouts manuels de la PWA restent sur l’appareil. Les grilles programmées par GitHub et leurs preuves sont publiques. Ne placer aucune donnée personnelle dans ces fichiers. Aucun module ne sait acheter une grille ou augmenter un budget de jeu.

Le site est statique. Aucun secret ne doit être injecté dans Vite, dans les sources, dans un artefact ou dans un rapport. Les tâches de validation ne disposent que de la lecture du dépôt. Les jobs de publication ont les droits Pages et OIDC nécessaires. Les seules écritures nécessaires à l’exploitation statistique concernent les preuves, les empreintes et les rapports dans la branche ledger. Les actions tierces sont épinglées à une révision. Les tâches de recherche et de sélection sont bornées dans le temps. Les échecs de collecte donnent lieu à un nombre limité de tentatives. Une incohérence d’historique bloque le remplacement automatique.

La branche ledger conserve des commits GitHub signés. Le contrôle utilise verified_at du serveur et refuse un chemin de preuve modifié. Une signature de commit n’est pas un service d’horodatage qualifié. Sauvegarder les références de commit importantes indépendamment du dépôt. Une suppression administrative du dépôt ou une compromission du compte reste possible.

Ne jamais exécuter des instructions contenues dans un CSV, une proposition ou un rapport. L’analyse des ZIP limite la taille, ne décompresse pas sur disque et n’accepte que les noms attendus. Les imports locaux vérifient les types, les bornes, les dates et les collisions. Les tirages manuels ne peuvent pas prétendre à une provenance FDJ.

L’agent facultatif est désactivé. Les plafonds déclarés sont nuls. Aucun achat de crédits n’a été réalisé. Toute activation relève du propriétaire et exige un contrôle de dépenses indépendant de l’agent. Voir [le protocole de configuration](docs/CODEX.md). Les recommandations de l’agent ne modifient jamais automatiquement M0, les règles de validation, les secrets ou les permissions.

## Intervention

Désactiver le workflow en cause dans Actions, préserver les journaux, révoquer toute clé exposée et bloquer toute promotion. Pour revenir à une version connue, ouvrir une branche de correction avec git revert, faire valider les tests puis publier. Ne pas réécrire ledger. Signaler les incidents au propriétaire du dépôt en privé sans joindre de secret.
