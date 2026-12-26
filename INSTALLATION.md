# Installer EuroLab

## iPhone 16

1. Dans Safari, ouvrir [EuroLab](https://dublinx972-dotcom.github.io/eurolab/).
2. Attendre l’affichage des deux tirages et ouvrir une première fois le Laboratoire avec une connexion réseau.
3. Dans le menu Partager, choisir **Sur l’écran d’accueil** ou **Ajouter à l’écran d’accueil** selon la version d’iOS. Conserver l’ouverture en app web si Safari propose l’option. Valider Ajouter.
4. Lancer EuroLab depuis l’icône, laisser la première installation du cache se terminer, puis essayer une simulation en mode avion.

Les données sont stockées dans le contexte du navigateur ou de la PWA. Un effacement du stockage, une désinstallation ou l’éviction du cache par iOS peut les supprimer. Exporter les expériences importantes. À l’ouverture suivante avec une connexion, l’app vérifie la livraison disponible. Une seconde ouverture peut être nécessaire pour changer de version du service worker. La fréquence de parution des résultats dépend de la FDJ et de GitHub.

## Ordinateur

La procédure de compilation figure dans le README. Dans la copie locale déjà compilée, lancer **Ouvrir EuroLab.cmd** puis visiter l’adresse indiquée. Fermer le terminal ou utiliser Ctrl+C pour arrêter le serveur. Le mode fichier direct ne permet pas de charger tous les modules.

## Exploitation distante

Le dépôt public utilise la source GitHub Actions de Pages. La validation précède la recherche, puis la publication. Le workflow avant tirage s’exécute tous les jours à 13 h 17 et 16 h 17 UTC. Il consulte le calendrier de Paris et ne crée qu’un enregistrement par jeu et par date. Le contrôle du soir est programmé à 21 h 47 UTC les jours habituels de tirage, avec nouvelle tentative quotidienne à 6 h 23 UTC. L’heure de lancement n’est jamais garantie. Les exceptions connues se saisissent dans calendar.json, par exemple une date associée à null pour une annulation ou à une heure locale HH:MM pour une clôture spéciale. Cette table concerne les travaux distants. La PWA annonce le calendrier habituel.

En cas d’incident, consulter [les exécutions](https://github.com/dublinx972-dotcom/eurolab/actions). Un administrateur peut relancer un workflow manuellement sur main. Ne pas réécrire une preuve antérieure. La dernière version fonctionnelle reste en ligne si la validation échoue. Pour une nouvelle installation dans un autre dépôt, créer la branche ledger à partir du premier commit de main, configurer Pages sur GitHub Actions, revoir les liens et autoriser les tâches d’écriture de rapports sur ledger. Ne fournir aucun secret pour les statistiques ordinaires.
