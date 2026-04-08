/**
 * Aplica CONFIG.BRAND ao HTML (títulos, textos e alts).
 * Deve ser carregado depois de config.js e antes de script.js.
 */
(function applyBrandFromConfig() {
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
      el.setAttribute("alt", b.logoAlt || `Logo ${name}`);
    });

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el && text != null && text !== "") el.textContent = text;
    };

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

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else {
    run();
  }
})();
