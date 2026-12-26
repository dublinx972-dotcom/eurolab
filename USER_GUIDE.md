# Utiliser EuroLab

## Commencer par une question mesurable

Pour tester par exemple l’intérêt de la diversification, sélectionner Loto, puis Backtest et M8. Entrer 2 000 candidates, cinq grilles, 48 tirages. Le témoin M0 est ajouté automatiquement. Cliquer sur le moteur dans le tableau pour lire ses résultats. Refaire le test sur EuroMillions en conservant la fenêtre propre à ce jeu. Les résultats restent exploratoires.

## Lire les écrans

- **Accueil** montre les derniers résultats de la base officielle, les prochaines dates habituelles et une courbe des sommes. Toucher la courbe pour lire un tirage. La ligne pointillée indique l’espérance sous uniformité.
- **Simulation** traite localement de 1 à 1 000 000 de candidates distinctes. Les scores séparables disposent aussi d’un classement exhaustif qui ignore cette limite d’échantillonnage. M0 et M8 ne fournissent pas un ordre déterministe séparable de tout l’univers.
- **Grilles** conserve les portefeuilles par jeu. Chaque ligne indique le rang dans la sélection et ses caractéristiques. Les scores ne se comparent pas d’un moteur à l’autre.
- **Statistiques** distingue les cinq numéros du complément. Les cases présentent les fréquences, les retards et les associations. Un retard élevé ne signifie pas que le numéro devient plus probable.
- **Backtest** utilise des dates inclusives et les derniers tirages de l’intervalle. La première observation sans aucun passé est ignorée. M0 seul donne un contrôle de référence. L’option Tous les moteurs multiplie le travail par dix. Le plafond de 100 millions d’évaluations locales par tâche protège le navigateur. Les paliers sont des nombres séparés par des virgules sans séparateur de milliers.
- **Réduction** déplie les paliers. La première diminution représente l’échantillon initial. Les suivantes sont des préfixes du classement. Choisir la grille complète, les cinq numéros ou le complément. Le ratio 1 correspond à l’espérance, sans fournir à lui seul une preuve d’équivalence.
- **Suivi prospectif** permet de fixer un portefeuille avant la clôture. La graine dépend du jeu et de la date, ce qui peut changer les grilles par rapport au mode Simulation. Les preuves locales ne quittent pas l’appareil. Les preuves distantes correspondent aux moteurs programmés sur GitHub et restent distinctes des choix locaux.
- **Laboratoire** présente les campagnes du dépôt, l’analyse complémentaire et l’état initial de l’agent. Les six méthodes de l’étude Python produisent chacune un quintet, à distinguer des portefeuilles à cinq grilles.
- **Comparateur** rapporte les correspondances à 25/N, où N vaut 49 ou 50. Il ne fusionne aucune série.
- **Paramètres** affiche les dates absentes, les sources et leurs empreintes. L’actualisation recharge le dernier jeu de données publié. Les archives FDJ sont importées sur le serveur de calcul.

## Reprise et exports

Une pause de backtest conserve les étapes déjà calculées. Après une fermeture imprévue, sélectionner le même jeu, puis Reprendre dans Backtest. Un point est sauvegardé au plus toutes les cinq évaluations. Les calculs de portefeuille recommencent depuis leur graine en cas de pause. La fermeture d’iOS ne permet pas de poursuivre un worker.

Exporter chaque backtest à conserver avant de le remplacer. La sauvegarde JSON générale est une archive de consultation. Seul l’import de tirages est intégré dans cette version. Les imports manuels ne peuvent écraser un résultat officiel. Les données manuelles sont exclues des preuves et des indicateurs officiels.

Un montant N/D signale une information insuffisante. Le simulateur n’invente aucun prix ni rapport et exclut My Million, Étoile+, codes Loto et second tirage de son bilan.
