NAIA-SAGI BLOG GRID — VERSION DE TRAVAIL

CONTENU
- index.html : page de la grille
- style.css : présentation responsive
- config.js : libellés et adresses des six rubriques
- app.js : boutons FR/ENG, filtres, cartes et pagination
- functions/api/articles.js : fonction Cloudflare Pages qui tente de récupérer les pages publiques Google Sites

IMPORTANT AVANT INSTALLATION
Cette version est un premier prototype technique, pas encore une version validée en production.
Les pages Google Sites peuvent changer leur HTML et certaines rubriques peuvent exposer les articles différemment.
Il faut tester la fonction sur Cloudflare avant de publier la grille.

POINTS À VÉRIFIER
1. Le chemin de la rubrique Divagations est configuré selon l'adresse communiquée : /blog/fr/divagations-blog.
2. Les dates sont extraites si elles apparaissent comme « Date : 07 décembre 2026 » ou « Publication date: December 07, 2026 ».
3. Les liens d'articles, les images et les descriptions dépendent du HTML réellement fourni par Google Sites.
4. Si Google Sites ne fournit pas les liens d'articles dans une page, cette méthode ne peut pas les deviner : il faudra adapter la source.
5. Le système est configuré pour afficher 9 articles par page, 3 colonnes sur ordinateur, 2 sur tablette et 1 sur téléphone.

DÉPLOIEMENT
Le dossier doit être déployé comme un projet Cloudflare Pages (Direct Upload ou via Git).
La présence du dossier functions/ permet à Pages de créer /api/articles.
Ne pas déployer seulement index.html : envoyer tout le contenu du dossier.
