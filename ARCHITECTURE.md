# Architecture d’EuroLab

Une application React et TypeScript embarque un noyau déterministe utilisable dans un Web Worker ou sous Node 24. Les modules de jeu portent le calendrier, les règles datées et la table de rangs. Les paramètres et les résultats sont indexés par jeu. Les archives officielles sont lues en Python, contrôlées puis réduites en JSON, sans exécuter leur contenu. Les données et les preuves locales résident dans IndexedDB.

Le navigateur lit la dernière livraison statique. Un service worker la met en cache. Les travaux durables et les preuves prospectives sont confiés à GitHub Actions. Aucun secret ni agent d’écriture n’est embarqué dans le navigateur. Les tâches du téléphone peuvent être suspendues par iOS.

Les espaces sont indexés exactement. La sélection dans un échantillon et le classement exhaustif sont des opérations distinctes. Les analyses rétrospectives restent exploratoires. Les risques principaux sont la fuite temporelle, la sélection multiple, les ruptures de règles, les corrections de source et les faux horodatages. Voir METHODOLOGY.md et SECURITY.md.
