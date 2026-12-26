# Sources et qualité des données

Les deux pages FDJ proposent explicitement le téléchargement de fichiers ZIP et la construction de statistiques. La collecte découvre uniquement les liens HTTPS publiés vers le service de documentation FDJ. Elle ne s’authentifie pas, ne contourne pas de contrôle et ne lit pas les comptes de joueurs. L’accès public ne constitue pas à lui seul une licence générale de redistribution. Aucune licence générale de republication automatisée n’a été identifiée dans les pages d’archives. Les ZIP bruts restent hors du dépôt. Réexaminer les conditions avant réutilisation commerciale ou changement de cadence.

- [Archives EuroMillions](https://www.fdj.fr/jeux-de-tirage/euromillions-my-million/historique) et [règles actuelles](https://www.fdj.fr/jeux-de-tirage/euromillions-my-million/comment-jouer)
- [Archives Loto](https://www.fdj.fr/jeux-de-tirage/loto/historique) et [règles actuelles](https://www.fdj.fr/jeux-de-tirage/loto/comment-jouer)
- [Horaires FDJ](https://www.fdj.fr/mag/questions/horaire-jeux-tirages), [rangs EuroMillions](https://cdn-media.fdj.fr/static/contrib/files/pdf/euromillions_tableau-multiples.pdf) et [règlement Loto](https://media.fdj.fr/generated/media/JEUX/reglement_loto.pdf)

## Photographie au 26 décembre 2026

Six ZIP EuroMillions, onze ZIP Loto. L’empreinte SHA-256, l’adresse, la date de récupération, le nom CSV et le nombre de lignes sont exportables dans Paramètres. Reconstruction locale à partir des ZIP archivés, sans réseau, avec l’option --offline.

| Série | Période ou effectif | Traitement |
|---|---|---|
| EuroMillions | 13 février 2004 au 25 décembre 2026 | 2 010 tirages. 9 étoiles, 11 dès le 10 mai 2011, 12 dès le 27 septembre 2016 |
| Loto moderne | 6 octobre 2008 au 23 décembre 2026 | 2 851 tirages principaux. 6 rangs puis 9 dès le 6 mars 2017 |
| Loto ancien | 4 858 résultats | Six boules et complémentaire, conservation isolée |
| Super Loto | 43 anciens et 62 modernes | Série distincte |
| Grand Loto et Noël | 11 résultats | Série distincte |
| Second tirage | 1 117 résultats rattachés | Cinq numéros sans Chance, hors rendement principal |

Le lundi 4 novembre 2019 n’apparaît pas entre les deux ZIP du Loto classique. La date reste signalée et n’est pas interpolée. L’absence de date attendue ne prouve pas qu’un tirage a eu lieu. Les anciens francs, les options et les tirages spéciaux ne sont pas convertis en gains modernes. Les rapports du premier rang ne sont pas assimilés automatiquement au jackpot annoncé. Les rapports européens et effectifs français sont conservés séparément. Coûts retenus pour l’analyse principale, 2,50 € à partir du format à douze étoiles, 2,20 € à partir du Loto à neuf rangs. Les prix des périodes précédentes restent non renseignés. L’option du second tirage coûte actuellement 0,80 € en plus selon la page FDJ. Elle reste hors simulation.

Un conflit de contenu sur un tirage conservé interrompt l’import local et génère un fichier de conflits. Le serveur compare le condensat du préfixe des tirages principaux au registre de la branche ledger. En cas de correction justifiée, conserver les deux versions, expliquer la décision et réviser la référence après revue. Les anciennes archives spéciales restent à contrôler séparément.
