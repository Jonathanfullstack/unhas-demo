/**
 * Aplica CONFIG.BRAND ao HTML (títulos, textos e alts).
 * Deve ser carregado depois de config.js e antes de script.js.
 */
(function applyBrandFromConfig() {
  /** Favicon / ícone da aba: mesma imagem da logo (CONFIG.BRAND.logoPath). */
  function updateFaviconFromBrand() {
    if (typeof CONFIG === "undefined" || !document.head) return;
    const b = CONFIG.BRAND || {};
    const logoPath = (b.logoPath || "logo.png").trim();
    const logoKey =
      b.logoCacheKey != null ? String(b.logoCacheKey) : "1";
    const logoUrl = logoPath.includes("?")
      ? `${logoPath}&v=${encodeURIComponent(logoKey)}`
      : `${logoPath}?v=${encodeURIComponent(logoKey)}`;
    const basePath = logoPath.split("?")[0];
    const ext = basePath.includes(".")
      ? basePath.split(".").pop().toLowerCase()
      : "png";
    const mime =
      ext === "svg"
        ? "image/svg+xml"
        : ext === "ico"
          ? "image/x-icon"
          : ext === "webp"
            ? "image/webp"
            : "image/png";

    const touch = (rel, attrs = {}) => {
      let el = document.querySelector(`link[rel="${rel}"]`);
      if (!el) {
        el = document.createElement("link");
        el.rel = rel;
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        document.head.appendChild(el);
      }
      el.href = logoUrl;
      if (rel === "icon") el.type = mime;
    };

    touch("icon");
    touch("shortcut icon");
    touch("apple-touch-icon");
  }

  function run() {
    if (typeof CONFIG === "undefined") return;
    const b = CONFIG.BRAND || {};
    const name = b.name || "Studio Unhas";
    const path = window.location.pathname || "";
    const isAdmin = path.includes("admin");
    document.title = isAdmin
      ? `Painel administrativo — ${name}`
      : `${name} — Agendamento online`;

    document.querySelectorAll("[data-brand-logo-alt]").forEach((el) => {
      const label = b.logoAlt || `Logo ${name}`;
      const tag = el.tagName && el.tagName.toLowerCase();
      if (tag === "img") {
        el.setAttribute("alt", label);
      } else if (tag === "a") {
        el.setAttribute("aria-label", label);
        el.setAttribute("title", name);
      } else {
        el.setAttribute("aria-label", label);
      }
    });

    const logoPath = (b.logoPath || "logo.png").trim();
    const logoKey =
      b.logoCacheKey != null ? String(b.logoCacheKey) : "1";
    document.querySelectorAll("img.brand-logo-img").forEach((img) => {
      const url = logoPath.includes("?")
        ? `${logoPath}&v=${encodeURIComponent(logoKey)}`
        : `${logoPath}?v=${encodeURIComponent(logoKey)}`;
      img.src = url;
    });

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el && text != null && text !== "") el.textContent = text;
    };

    setText("brandDashTitle", name);

    setText("brandHeroHeadline", b.heroHeadline);
    setText("brandHeroDescription", b.heroDescription);
    const heroImg = document.getElementById("brandHeroImage");
    if (heroImg && b.heroImageAlt) heroImg.setAttribute("alt", b.heroImageAlt);
    setText("brandSalonTitle", b.salonTitle);
    setText("brandSalonText", b.salonText);
    setText("brandPortfolioSubtitle", b.portfolioSubtitle);
    setText("brandPortfolioTitle", b.portfolioTitle);
    setText("brandPortfolioDesc", b.portfolioDescription);

    const footer = document.getElementById("brandFooter");
    if (footer) {
      const year = new Date().getFullYear();
      const credit = b.footerCreditHtml
        ? ` ${b.footerCreditHtml.trim()}`
        : "";
      footer.innerHTML = `© ${year} ${name}.${credit}`;
    }
  }

  updateFaviconFromBrand();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
