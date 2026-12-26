# Expériences reproductibles

## Campagne de réduction

Chaque protocole est défini dans experiments par jeu. Les journaux détaillés sont générés par pnpm research et sont exclus du versionnement quand ils sont volumineux. Les deux synthèses initiales et la comparaison sont dans reports. Les publications suivantes utilisent le registre ledger. Les horodatages de calcul et durées peuvent varier. Les paramètres et sélections sont reproductibles à historique identique.

## Étude avancée

Utiliser Python 3.12 dans un environnement isolé. Installer les paquets épinglés par `python -m pip install -r research/requirements.txt`, puis exécuter `python research/shared/study.py`. Les fichiers diagnostics.json contiennent les périodes, les paramètres, les statistiques, les intervalles et les points atypiques. Les résultats sont affichés après une nouvelle recherche et une compilation. Les diagnostics ont leur propre date de fin, distincte de l’actualisation quotidienne du registre principal.

| Mesure sur les numéros | EuroMillions | Loto |
|---|---:|---:|
| Tirages du format étudié | 1 070 | 1 534 |
| p simulée d’uniformité | 0,290 | 0,822 |
| p de rupture après permutation | 0,404 | 0,864 |
| Quintet uniforme sur 120 tirages, moyenne | 0,525 | 0,458 |
| Quintet logistique, moyenne | 0,458 | 0,550 |

Ces moyennes concernent un quintet de numéros par tirage. Les essais ne produisent aucune validation prospective. Les différences ne justifient pas de transfert automatique entre jeux.

## Tests

Exécuter `pnpm test`, `pnpm bench`, puis `pnpm build`. Pour le test navigateur, rendre Playwright disponible dans le chemin de modules de Node et installer Chrome. Lancer `node tests/mobile.cjs`. Un serveur de test temporaire écoute sur la boucle locale, le profil est éphémère. Le test vérifie les vues 393 × 852 et 1 440 × 960, le changement de jeu, le calcul en worker, la pause, la reprise, une preuve, le rechargement hors ligne et le comparateur.
