# EuroLab

[Ouvrir l’application](https://dublinx972-dotcom.github.io/eurolab/) · [Installer sur iPhone](INSTALLATION.md) · [Guide](USER_GUIDE.md) · [Méthode](METHODOLOGY.md) · [Avancement](PROGRESS.md)

Laboratoire de simulation en français pour EuroMillions et le Loto français. La version 0.2.0 utilise les archives officielles de la FDJ. L’application fonctionne sans compte, sans paiement et sans appel d’IA.

| Jeu principal | Historique initial | Espace complet actuel | Dernier tirage de la livraison initiale |
|---|---:|---:|---|
| EuroMillions | 2 010 | 139 838 160 | 25 décembre 2026 |
| Loto moderne | 2 851 | 19 068 840 | 23 décembre 2026 |

Les états à jour se trouvent dans [le registre des rapports](https://github.com/dublinx972-dotcom/eurolab/tree/ledger/reports) et [les engagements avant tirage](https://github.com/dublinx972-dotcom/eurolab/tree/ledger/proofs). Les documents de la branche principale décrivent la livraison initiale.

## Suggestions depuis le téléphone

Accéder directement au [Loto](https://dublinx972-dotcom.github.io/eurolab/#suggestions/loto) ou à [EuroMillions](https://dublinx972-dotcom.github.io/eurolab/#suggestions/euromillions). Les rubriques **Prochain tirage** et **Bilan** permettent de consulter les cinq propositions publiques, de vérifier chaque correspondance et de créer une série personnelle.

GitHub Actions prépare les bilans et les cinq grilles suivantes même lorsque tous les appareils sont éteints. Les sélections privées sont traitées uniquement sur le téléphone lors de la mise à jour des résultats. Aucune clé API n’est nécessaire. Les fréquences passées ne changent pas les probabilités du prochain tirage.

## Première expérience

Dans Simulation, choisissez un jeu et un moteur. Utilisez ensuite Backtest pour comparer ce moteur à M0 sur les mêmes tirages et les mêmes candidates. Réduction indique le premier palier d’élimination et le nombre de quintets distincts. Aucune supériorité prédictive démontrée. La meilleure candidate retrouvée après coup ne représente pas une grille jouée.

## Reproduire localement

Avec Node 24, pnpm 11.25, Python 3.12, curl et Git, depuis la racine du dépôt cloné, exécuter dans cet ordre.

```sh
pnpm install --frozen-lockfile
python scripts/fdj.py
pnpm test
pnpm research
pnpm build
pnpm start
```

Le serveur écoute uniquement la boucle locale sur le port 4173. L’application de développement se lance avec `pnpm dev`. Le service worker est réservé au build de production. Les ZIP sont conservés par empreinte dans le répertoire local ignoré par Git. Une réimportation à partir de ces fichiers est possible avec `python scripts/fdj.py --offline`.

## Dossiers et références

- [Architecture du noyau et de la PWA](ARCHITECTURE.md)
- [Contrôles des données et sources officielles](docs/DATA.md)
- [Registre des moteurs](MODEL_REGISTRY.json) et [performances sur PC](BENCHMARKS.json)
- [Rapport EuroMillions](reports/euromillions/2026-12-25.md), [rapport Loto](reports/loto/2026-12-23.md) et [synthèse](reports/global/RECHERCHE.md)
- [Sécurité et coûts](SECURITY.md), [agent facultatif](docs/CODEX.md), [suivi des expériences](RESEARCH_LOG.md) et [priorités](ROADMAP.md)

EuroLab est un projet indépendant. Aucun passage d’ordre de jeu, aucune recommandation d’achat, aucun gain garanti. Les jeux d’argent présentent des risques et sont interdits aux mineurs.
