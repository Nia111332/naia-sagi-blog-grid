/*
 * Configuration de la grille Naia-Sagi.
 * Après déploiement, remplacez API_URL par l'adresse de votre fonction Cloudflare.
 */
window.NAIA_GRID_CONFIG = {
  API_URL: "/api/articles",
  ARTICLES_PER_PAGE: 9,
  categories: {
    fr: [
      { id: "all", label: "Tous les articles", url: "https://www.naia-sagi.com/blog" },
      { id: "journal", label: "Journal de bord", url: "https://www.naia-sagi.com/blog/fr/journal-de-bord" },
      { id: "discoveries", label: "Découvertes", url: "https://www.naia-sagi.com/blog/fr/decouvertes" },
      { id: "divagations", label: "Divagations", url: "https://www.naia-sagi.com/blog/fr/divagations-blog" }
    ],
    en: [
      { id: "all", label: "All Posts", url: "https://www.naia-sagi.com/blog/eng" },
      { id: "logbook", label: "Logbook", url: "https://www.naia-sagi.com/blog/eng/logbook" },
      { id: "discoveries", label: "Discoveries", url: "https://www.naia-sagi.com/blog/eng/discoveries" },
      { id: "musings", label: "Musings", url: "https://www.naia-sagi.com/blog/eng/musings" }
    ]
  }
};
