(() => {
  const cfg = window.NAIA_GRID_CONFIG;
  const state = { lang: "fr", category: "all", page: 1, articles: [] };
  const $ = (s) => document.querySelector(s);
  const grid = $("#article-grid"), status = $("#status"), nav = $("#category-nav");

  function categories() { return cfg.categories[state.lang]; }
  function selectedCategory() { return categories().find(c => c.id === state.category) || categories()[0]; }
  function renderLanguageButtons() {
    document.querySelectorAll(".language-button").forEach(btn => {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }
  function renderCategories() {
    nav.innerHTML = "";
    categories().forEach(cat => {
      const btn = document.createElement("button");
      btn.className = "category-button" + (cat.id === state.category ? " active" : "");
      btn.textContent = cat.label;
      btn.setAttribute("aria-pressed", String(cat.id === state.category));
      btn.addEventListener("click", () => { state.category = cat.id; state.page = 1; render(); });
      nav.appendChild(btn);
    });
  }
  function formatDate(value) {
    if (!value) return "";
    const d = new Date(value + "T12:00:00");
    if (Number.isNaN(d.getTime())) return value;
    return new Intl.DateTimeFormat(state.lang === "fr" ? "fr-FR" : "en-US",
      { day: "numeric", month: "long", year: "numeric" }).format(d);
  }
  function card(article) {
    const el = document.createElement("article");
    el.className = "article-card";
    const imageWrap = document.createElement("div"); imageWrap.className = "card-image-wrap";
    if (article.image) {
      const img = document.createElement("img"); img.className = "card-image";
      img.src = article.image; img.alt = article.title || ""; img.loading = "lazy";
      img.onerror = () => { imageWrap.innerHTML = '<div class="card-placeholder">Naia-Sagi</div>'; };
      imageWrap.appendChild(img);
    } else imageWrap.innerHTML = '<div class="card-placeholder">Naia-Sagi</div>';
    const category = document.createElement("div"); category.className = "card-category"; category.textContent = article.categoryLabel || "";
    const title = document.createElement("h2"); title.className = "card-title";
    const titleLink = document.createElement("a"); titleLink.href = article.url; titleLink.textContent = article.title; titleLink.target = "_blank"; titleLink.rel = "noopener";
    title.appendChild(titleLink);
    const date = document.createElement("div"); date.className = "card-date"; date.textContent = formatDate(article.date);
    const desc = document.createElement("p"); desc.className = "card-description"; desc.textContent = article.description || "";
    const link = document.createElement("a"); link.className = "read-link"; link.href = article.url; link.target = "_blank"; link.rel = "noopener"; link.textContent = state.lang === "fr" ? "Lire l’article →" : "Read article →";
    el.append(imageWrap, category, title, date, desc, link);
    return el;
  }
  function filteredArticles() {
    return state.articles.filter(a => a.lang === state.lang && (state.category === "all" || a.categoryId === state.category))
      .sort((a,b) => (b.date || "").localeCompare(a.date || ""));
  }
  function renderPagination(totalPages) {
    const p = $("#pagination"); p.innerHTML = "";
    if (totalPages <= 1) return;
    const add = (label, page, disabled = false, active = false) => {
      const b = document.createElement("button"); b.className = "page-button" + (active ? " active" : "");
      b.textContent = label; b.disabled = disabled; b.addEventListener("click", () => { state.page = page; render(); window.scrollTo({top:0,behavior:"smooth"}); }); p.appendChild(b);
    };
    add("‹", Math.max(1,state.page-1), state.page===1);
    for (let n=1;n<=totalPages;n++) add(String(n), n, false, n===state.page);
    add("›", Math.min(totalPages,state.page+1), state.page===totalPages);
  }
  function render() {
    renderLanguageButtons(); renderCategories();
    const cat = selectedCategory();
    $("#section-title").textContent = cat.label;
    const list = filteredArticles(), pages = Math.max(1, Math.ceil(list.length / cfg.ARTICLES_PER_PAGE));
    state.page = Math.min(state.page, pages);
    $("#results-count").textContent = `${list.length} ${state.lang === "fr" ? "article(s)" : "post(s)"}`;
    grid.innerHTML = "";
    list.slice((state.page-1)*cfg.ARTICLES_PER_PAGE, state.page*cfg.ARTICLES_PER_PAGE).forEach(a => grid.appendChild(card(a)));
    status.hidden = list.length > 0;
    status.textContent = list.length ? "" : (state.lang === "fr" ? "Aucun article trouvé dans cette rubrique." : "No posts found in this category.");
    renderPagination(pages);
  }
  let loading = false;
  async function load(silent = false) {
    if (loading) return;
    loading = true;
    try {
      const response = await fetch(cfg.API_URL, {
        headers: { "Accept": "application/json" },
        cache: "no-store"
      });
      if (!response.ok) throw new Error(`Erreur serveur (${response.status})`);
      const data = await response.json();
      state.articles = Array.isArray(data.articles) ? data.articles : [];
      status.hidden = true;
      status.classList.remove("error");
      render();
    } catch (err) {
      if (!silent || !state.articles.length) {
        status.hidden = false;
        status.classList.add("error");
        status.textContent = "Les articles ne peuvent pas encore être chargés. Vérifiez le déploiement de la fonction Cloudflare.";
      }
      console.error(err);
    } finally {
      loading = false;
    }
  }
  document.querySelectorAll(".language-button").forEach(btn => btn.addEventListener("click", () => {
    state.lang = btn.dataset.lang; state.category = "all"; state.page = 1; render();
  }));
  renderLanguageButtons(); renderCategories();
  load();
  // Refresh the catalogue every 10 seconds without interrupting an active request.
  window.setInterval(() => load(true), 10000);
})();
