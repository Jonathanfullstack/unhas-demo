// Base white-label — agendamento para empreendedoras do ramo de unhas
// Personalize BRAND, credenciais e WhatsApp antes de entregar ao cliente final.

const CONFIG = {
  // Credenciais do painel admin (altere em produção)
  ADMIN_USERNAME: "teste",
  ADMIN_PASSWORD: "12345",

  // WhatsApp da profissional (DDI + DDD + número, só dígitos) — notificações de novos agendamentos
  OWNER_WHATSAPP: "5511900000000",

  /** Textos e nome exibidos no site (demo — substitua pelo da sua cliente) */
  BRAND: {
    name: "Studio Unhas Demo",
    logoAlt: "Logo do estúdio de unhas",
    /** Imagem da marca na pasta do site (ex.: logo.png ou marca.svg). Também usada como favicon da aba. */
    logoPath: "logo.png",
    /** Altere ao trocar o ficheiro para evitar cache antigo no browser */
    logoCacheKey: "2",
    heroHeadline: "Unhas impecáveis com quem vive de detalhe.",
    heroDescription:
      "Alongamento, gel, blindagem, nail art e muito mais. Agende online em poucos cliques e ofereça uma experiência premium às suas clientes.",
    heroImageAlt: "Atendimento profissional em nail design",
    salonTitle: "Nosso espaço",
    salonText:
      "Ambiente limpo, acolhedor e pensado para o conforto durante o atendimento. Equipamentos e materiais de qualidade para um resultado duradouro.",
    portfolioSubtitle: "Inspirações",
    portfolioTitle: "Portfólio de unhas",
    portfolioDescription:
      "Alguns estilos e técnicas que você pode oferecer — personalize este texto e as fotos com o trabalho real do estúdio.",
    // HTML opcional após o © (ex.: crédito da agência). Deixe vazio para não exibir nada.
    footerCreditHtml: "",
  },

  get API_BASE_URL() {
    const hostname = window.location.hostname;
    const protocol = window.location.protocol;
    const port = window.location.port;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return port
        ? `${protocol}//${hostname}:${port}`
        : `${protocol}//${hostname}`;
    }
    return `${protocol}//${hostname}${port ? `:${port}` : ""}`;
  },

  WORKING_HOURS: {
    morning: { start: 9, end: 11 },
    afternoon: { start: 14, end: 18 },
    interval: 120,
    closedDays: [0, 1],
  },

  DEFAULT_SERVICES: [
    {
      id: 1,
      name: "Alongamento de Fibra de Vidro",
      duration: 120,
      price: 180.0,
      description: "Alongamento com fibra de vidro — estrutura leve e natural.",
    },
    {
      id: 2,
      name: "Alongamento em Gel",
      duration: 120,
      price: 180.0,
      description: "Alongamento em gel — formato e cor à escolha da cliente.",
    },
    {
      id: 3,
      name: "Esmaltação em Gel",
      duration: 120,
      price: 70.0,
      description: "Esmaltação em gel sobre unha natural — brilho e durabilidade.",
    },
    {
      id: 4,
      name: "Blindagem",
      duration: 120,
      price: 120.0,
      description: "Fortalecimento e proteção para unhas fracas ou quebradiças.",
    },
    {
      id: 5,
      name: "Manutenção de Alongamento",
      duration: 120,
      price: 110.0,
      description: "Manutenção e preenchimento de alongamento existente.",
    },
    {
      id: 6,
      name: "Manutenção de Blindagem",
      duration: 120,
      price: 90.0,
      description: "Retoque e manutenção da blindagem.",
    },
  ],
};

console.log("🌐 Configuração carregada (base nail studio / white-label)");
console.log("🔗 API Base URL:", CONFIG.API_BASE_URL);
