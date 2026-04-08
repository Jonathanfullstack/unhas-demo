// Configurações do sistema são carregadas do arquivo config.js
// CONFIG é definido globalmente no config.js

// Classe principal do sistema
class NailStudioAgendaApp {
  constructor() {
    this.services = [];
    this.appointments = [];
    this.clients = [];
    this.selectedService = null;
    this.selectedDate = null;
    this.selectedTime = null;
    this.autoRefreshInterval = null;
    this.isRefreshing = false; // Flag para evitar múltiplas atualizações simultâneas
    this.carouselHealthInterval = null; // Intervalo de verificação de saúde do carrossel
    this.isProduction =
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1";

    this.initializeData();
    this.init();

    // Configurar verificação automática de agendamentos passados
    this.setupAutoCompletionTimer();

    // Inicializar portfólio minimalista
    this.initPortfolio();

    // Inicializar animações de scroll
    this.initScrollAnimations();
  }

  // Sistema de animações baseado em scroll
  initScrollAnimations() {
    // Remover classe de preload após carregamento
    document.body.classList.remove("preload-animations");

    // Verificar se o usuário prefere reduzir animações
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      console.log("⚡ Animações reduzidas para acessibilidade");
      return;
    }

    // Criar observer para elementos que entram na tela
    const observerOptions = {
      threshold: 0.1,
      rootMargin: "0px 0px -50px 0px",
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");

          // Adicionar delay escalonado para cards
          if (entry.target.classList.contains("portfolio-card")) {
            const index = Array.from(
              entry.target.parentElement.children,
            ).indexOf(entry.target);
            entry.target.style.animationDelay = `${index * 0.2}s`;
          }

          // Parar de observar elemento após animação
          observer.unobserve(entry.target);
        }
      });
    }, observerOptions);

    // Observar elementos que devem ser animados
    const animatedElements = document.querySelectorAll(
      ".animate-on-scroll, .portfolio-card, .service-card",
    );
    animatedElements.forEach((el) => {
      observer.observe(el);
    });

    // Efeito de parallax suave no header (throttled) - Apenas desktop
    if (window.innerWidth > 768) {
      let ticking = false;
      const handleScroll = () => {
        if (!ticking) {
          requestAnimationFrame(() => {
            const scrolled = window.pageYOffset;
            const parallaxElements = document.querySelectorAll(
              ".presentation-section",
            );

            parallaxElements.forEach((element) => {
              const speed = 0.2; // Reduzido ainda mais
              element.style.transform = `translateY(${scrolled * speed}px)`;
            });

            ticking = false;
          });
          ticking = true;
        }
      };

      window.addEventListener("scroll", handleScroll, { passive: true });
    }

    console.log("✨ Sistema de animações inicializado com otimizações");
  }

  // Configura timer para verificação automática de agendamentos passados
  setupAutoCompletionTimer() {
    try {
      console.log(
        "⏰ Configurando verificação automática de agendamentos passados...",
      );

      // Verificar a cada 5 minutos (300.000 ms)
      const checkInterval = 5 * 60 * 1000;

      // Primeira verificação imediata
      setTimeout(() => {
        this.checkAndCompletePastAppointments();
      }, 1000);

      // Verificação periódica
      setInterval(() => {
        this.checkAndCompletePastAppointments();
      }, checkInterval);

      console.log("✅ Timer configurado para verificar a cada 5 minutos");
    } catch (error) {
      console.error("❌ Erro ao configurar timer:", error);
    }
  }

  // Verifica e completa agendamentos passados (chamada pelo timer)
  async checkAndCompletePastAppointments() {
    try {
      console.log("⏰ Verificação automática de agendamentos passados...");

      const appointments = await this.getAppointments();
      const updatedCount = await this.autoCompletePastAppointments(
        appointments,
      );

      if (updatedCount > 0) {
        console.log(
          `🎯 ${updatedCount} agendamentos atualizados automaticamente`,
        );
      }
    } catch (error) {
      console.error("❌ Erro na verificação automática:", error);
    }
  }

  // Normalizar status do português para inglês (função global da classe)
  normalizeStatus(status) {
    if (!status) return "confirmed";
    const statusLower = String(status).toLowerCase();
    if (statusLower === "confirmado") return "confirmed";
    if (statusLower === "concluído" || statusLower === "concluido")
      return "completed";
    if (statusLower === "cancelado") return "cancelled";
    return statusLower;
  }

  async init() {
    try {
      console.log("🚀 Iniciando sistema...");

      console.log("📡 Carregando dados...");
      await this.loadData();

      console.log("🔗 Configurando event listeners...");
      this.setupEventListeners();

      console.log("📄 Carregando conteúdo da página...");
      this.loadPageContent();

      console.log("📱 Configurando menu mobile...");
      this.setupMobileMenu();
      console.log("✅ setupMobileMenu chamado com sucesso!");

      console.log("✅ Sistema iniciado com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao inicializar sistema:", error);
    }
  }

  // Carregar dados da API Python
  async loadData() {
    try {
      console.log("🔄 Carregando dados...");

      // Carregar serviços
      this.services = await this.getServices();
      console.log("✅ Serviços carregados:", this.services.length);

      // Carregar agendamentos
      this.appointments = await this.getAppointments();
      console.log("✅ Agendamentos carregados:", this.appointments.length);

      // Carregar clientes
      this.clients = this.getClients();
      console.log("✅ Clientes carregados:", this.clients.length);
    } catch (error) {
      console.error("❌ Erro ao carregar dados:", error);

      // Fallback para dados locais
      this.services = JSON.parse(
        localStorage.getItem("clinica_services") ||
          JSON.stringify(CONFIG.DEFAULT_SERVICES),
      );
      this.appointments = JSON.parse(
        localStorage.getItem("clinica_appointments") || "[]",
      );
      this.clients = this.getClients();
    }
  }

  // Testar conectividade com a API (simplificado)
  async testConnectivity() {
    try {
      console.log("🌐 Testando conectividade com a API...");

      const response = await fetch("/api/test", {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      if (response.ok) {
        console.log("✅ API respondendo");
        return true;
      } else {
        console.warn("⚠️ API retornou erro:", response.status);
        return false;
      }
    } catch (error) {
      console.error("❌ Erro de conectividade:", error);
      return false;
    }
  }

  // Mostrar aviso de conectividade
  showConnectivityWarning(message) {
    // Remover aviso existente se houver
    this.hideConnectivityWarning();

    const warning = document.createElement("div");
    warning.id = "connectivityWarning";
    warning.className = "connectivity-warning";
    warning.innerHTML = `
      <div class="warning-content">
        <span class="warning-icon">⚠️</span>
        <span class="warning-text">${message}</span>
        <button class="warning-close" onclick="clinica.hideConnectivityWarning()">×</button>
      </div>
    `;

    document.body.appendChild(warning);

    // Auto-remover após 10 segundos
    setTimeout(() => {
      this.hideConnectivityWarning();
    }, 10000);
  }

  // Esconder aviso de conectividade
  hideConnectivityWarning() {
    const existingWarning = document.getElementById("connectivityWarning");
    if (existingWarning) {
      existingWarning.remove();
    }
  }

  // Inicializa dados no localStorage
  initializeData() {
    if (!localStorage.getItem("clinica_services")) {
      localStorage.setItem(
        "clinica_services",
        JSON.stringify(CONFIG.DEFAULT_SERVICES),
      );
    }
    if (!localStorage.getItem("clinica_appointments")) {
      localStorage.setItem("clinica_appointments", JSON.stringify([]));
    }
    if (!localStorage.getItem("clinica_clients")) {
      localStorage.setItem("clinica_clients", JSON.stringify([]));
    }
  }

  // Força atualização da interface admin
  async refreshAdminInterface() {
    try {
      console.log("🔄 Atualizando interface admin...");

      // Recarregar dados
      await this.loadData();

      // Recarregar dashboard
      await this.loadAdminDashboard();

      console.log("✅ Interface admin atualizada!");
    } catch (error) {
      console.error("❌ Erro ao atualizar interface admin:", error);
    }
  }

  // Função de debug para verificar agendamentos
  async debugAppointments() {
    try {
      console.log("🔍 DEBUG: Verificando agendamentos...");

      // Verificar API
      console.log("🌐 Testando API...");
      const apiAppointments = await this.getAppointments();
      console.log("📡 API retornou:", apiAppointments);

      // Verificar localStorage
      console.log("💾 Verificando localStorage...");
      const localAppointments = JSON.parse(
        localStorage.getItem("clinica_appointments") || "[]",
      );
      console.log("📱 localStorage tem:", localAppointments);

      // Verificar memória
      console.log("🧠 Verificando memória...");
      console.log("📋 this.appointments:", this.appointments);

      // Verificar container
      console.log("📦 Verificando container...");
      const container = document.getElementById("appointmentsList");
      console.log("🎯 Container encontrado:", container);

      return {
        api: apiAppointments,
        local: localAppointments,
        memory: this.appointments,
      };
    } catch (error) {
      console.error("❌ Erro no debug:", error);
      return null;
    }
  }

  // Função de debug completa para admin
  async debugAdmin() {
    try {
      console.log("🔍 DEBUG COMPLETO DO ADMIN...");

      // Verificar elementos DOM
      console.log("📦 Verificando elementos DOM...");
      const elements = {
        loginSection: document.getElementById("loginSection"),
        adminDashboard: document.getElementById("adminDashboard"),
        appointmentsList: document.getElementById("appointmentsList"),
        clientsList: document.getElementById("clientsList"),
        todayCount: document.getElementById("todayCount"),
        weekCount: document.getElementById("weekCount"),
        totalClients: document.getElementById("totalClients"),
        totalServices: document.getElementById("totalServices"),
      };

      console.log("🎯 Elementos encontrados:", elements);

      // Verificar dados
      console.log("📊 Verificando dados...");
      const data = {
        appointments: await this.getAppointments(),
        clients: await this.getClients(),
        services: await this.getServices(),
      };

      console.log("📋 Dados carregados:", data);

      // Verificar estatísticas
      console.log("📈 Verificando estatísticas...");
      await this.updateStatistics();

      return { elements, data };
    } catch (error) {
      console.error("❌ Erro no debug completo:", error);
      return null;
    }
  }

  // Força atualização das estatísticas
  async forceUpdateStatistics() {
    try {
      console.log("🔄 Forçando atualização das estatísticas...");

      // Recarregar dados
      await this.loadData();

      // Atualizar estatísticas
      await this.updateStatistics();

      console.log("✅ Estatísticas forçadas e atualizadas!");
    } catch (error) {
      console.error("❌ Erro ao forçar atualização das estatísticas:", error);
    }
  }

  // Configura event listeners
  setupEventListeners() {
    try {
      console.log("🔗 Configurando event listeners...");

      // Formulário de agendamento
      const bookingForm = document.getElementById("bookingForm");
      if (bookingForm) {
        bookingForm.addEventListener("submit", (e) => this.handleBooking(e));
        console.log(
          "✅ Event listener do formulário de agendamento configurado",
        );
      } else {
        console.warn("⚠️ Formulário de agendamento não encontrado");
      }

      // Formulário de busca de agendamentos
      const searchForm = document.getElementById("searchForm");
      if (searchForm) {
        searchForm.addEventListener("submit", (e) => this.handleSearch(e));
        console.log("✅ Event listener do formulário de busca configurado");
      } else {
        console.warn("⚠️ Formulário de busca não encontrado");
      }

      // Formulário de login admin
      const loginForm = document.getElementById("loginForm");
      if (loginForm) {
        loginForm.addEventListener("submit", (e) => this.handleLogin(e));
        console.log(
          "✅ Event listener do formulário de login admin configurado",
        );
      } else {
        console.error("❌ Formulário de login admin não encontrado!");
      }

      // Botão de logout
      const logoutBtn = document.getElementById("logoutBtn");
      if (logoutBtn) {
        logoutBtn.addEventListener("click", () => this.logout());
      }

      // Tabs do painel admin
      const tabBtns = document.querySelectorAll(".tab-btn");
      tabBtns.forEach((btn) => {
        btn.addEventListener("click", (e) =>
          this.switchTab(e.target.dataset.tab),
        );
      });

      // Botão de adicionar serviço - REMOVIDO TEMPORARIAMENTE
      // const addServiceBtn = document.getElementById("addServiceBtn");
      // if (addServiceBtn) {
      //   addServiceBtn.addEventListener("click", () => this.openServiceModal());
      // }

      // Formulário de serviço - REMOVIDO TEMPORARIAMENTE
      // const serviceForm = document.getElementById("serviceForm");
      // if (serviceForm) {
      //   serviceForm.addEventListener("submit", (e) =>
      //     this.handleServiceSubmit(e)
      //   );
      // }

      // Filtros e busca
      this.setupFilters();

      console.log("✅ Event listeners configurados com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao configurar event listeners:", error);
    }
  }

  // Configura filtros e busca
  setupFilters() {
    const filterStatus = document.getElementById("filterStatus");
    const filterDate = document.getElementById("filterDate");
    const filterService = document.getElementById("filterService");
    const searchAppointment = document.getElementById("searchAppointment");
    const searchClient = document.getElementById("searchClient");

    if (filterStatus) {
      filterStatus.addEventListener("change", () => this.filterAppointments());
    }
    if (filterDate) {
      filterDate.addEventListener("change", () => this.filterAppointments());
    }
    if (filterService) {
      filterService.addEventListener("change", () => this.filterAppointments());
    }
    if (searchAppointment) {
      searchAppointment.addEventListener("input", () =>
        this.filterAppointments(),
      );
    }
    if (searchClient) {
      searchClient.addEventListener("input", () => this.filterClients());
    }
  }

  // Carrega conteúdo específico da página
  async loadPageContent() {
    try {
      console.log("📄 Carregando conteúdo da página...");

      const currentPage =
        window.location.pathname.split("/").pop() || "index.html";
      console.log("📍 Página atual:", currentPage);

      switch (currentPage) {
        case "index.html":
        case "":
          console.log("🏠 Carregando página inicial...");
          await this.loadHomePage();
          break;

        case "admin.html":
          console.log("👨‍💼 Carregando página admin...");
          await this.loadAdminPage();
          break;

        default:
          console.log(
            "❓ Página não reconhecida, carregando página inicial...",
          );
          await this.loadHomePage();
          break;
      }

      console.log("✅ Conteúdo da página carregado!");
    } catch (error) {
      console.error("❌ Erro ao carregar conteúdo da página:", error);
    }
  }

  // Página inicial
  async loadHomePage() {
    console.log("🏠 [loadHomePage] Carregando página inicial...");
    // Aguardar um pouco para garantir que o DOM está totalmente pronto
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Verificar se o container existe antes de carregar serviços
    const servicesGrid = document.getElementById("servicesGrid");
    console.log(
      "🔍 [loadHomePage] Container servicesGrid encontrado:",
      servicesGrid ? "✅" : "❌",
    );

    if (!servicesGrid) {
      console.warn(
        "⚠️ [loadHomePage] Container não encontrado, aguardando mais 500ms...",
      );
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    await this.loadServices();
    this.setupDateValidation();
    this.setupTimeSlots();
    this.initTypingEffect(); // Inicializar efeito de digitação
    this.initScrollAnimations(); // Inicializar animações de scroll
    console.log("✅ [loadHomePage] Página inicial carregada!");
  }

  // Página administrativa
  async loadAdminPage() {
    try {
      console.log("👨‍💼 Carregando página administrativa...");

      // Primeiro verificar se já está autenticado
      this.checkAdminAuth();

      // Carregar dashboard admin
      await this.loadAdminDashboard();

      console.log("✅ Página administrativa carregada!");
    } catch (error) {
      console.error("❌ Erro ao carregar página administrativa:", error);
    }
  }

  // Verifica autenticação admin
  checkAdminAuth() {
    try {
      console.log("🔐 Verificando autenticação admin...");

      const isAuthenticated = sessionStorage.getItem("admin_authenticated");
      console.log("🔐 Status de autenticação:", isAuthenticated);

      if (isAuthenticated) {
        console.log("✅ Admin autenticado, mostrando dashboard");
        this.showAdminDashboard();
      } else {
        console.log("❌ Admin não autenticado, mostrando formulário de login");
        // Garantir que o formulário de login esteja visível
        this.showLoginForm();
      }

      console.log("✅ Verificação de autenticação concluída!");
    } catch (error) {
      console.error("❌ Erro ao verificar autenticação admin:", error);
      // Em caso de erro, mostrar formulário de login
      this.showLoginForm();
    }
  }

  // Carrega dashboard admin
  async loadAdminDashboard() {
    try {
      console.log("🚀 Carregando dashboard admin...");

      // Forçar atualização de serviços no admin
      try {
        await this.forceUpdateServicesInAdmin();
        console.log("🔧 Serviços atualizados no admin");
      } catch (error) {
        console.warn("⚠️ Erro ao atualizar serviços no admin:", error);
      }

      // Carregar estatísticas
      try {
        await this.updateStatistics();
        console.log("📊 Estatísticas atualizadas");
      } catch (error) {
        console.warn("⚠️ Erro ao carregar estatísticas:", error);
      }

      // Carregar aba de clientes
      try {
        await this.loadClientsTab();
        console.log("👥 Aba de clientes carregada");
      } catch (error) {
        console.warn("⚠️ Erro ao carregar aba de clientes:", error);
      }

      // Carregar aba de agendamentos
      try {
        await this.loadAppointmentsTab();
        console.log("📅 Aba de agendamentos carregada");
      } catch (error) {
        console.warn("⚠️ Erro ao carregar aba de agendamentos:", error);
      }

      // Carregar aba de finanças
      try {
        await this.loadFinancesTab();
        console.log("💰 Aba de finanças carregada");
      } catch (error) {
        console.warn("⚠️ Erro ao carregar aba de finanças:", error);
      }

      // Configurar atualização automática a cada 30 segundos
      this.setupAutoRefresh();

      // Popular filtros
      try {
        await this.populateServiceFilter();
        console.log("🔍 Filtros populados");
      } catch (error) {
        console.warn("⚠️ Erro ao popular filtros:", error);
      }

      console.log("✅ Dashboard admin carregado com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao carregar dashboard admin:", error);
      // Mesmo com erro, mostrar o dashboard
      console.log("🔄 Continuando com dashboard básico...");
    }
  }

  // Mostra dashboard admin
  showAdminDashboard() {
    try {
      console.log("👨‍💼 Mostrando dashboard admin...");

      const loginSection = document.getElementById("loginSection");
      const adminDashboard = document.getElementById("adminDashboard");

      console.log("🔍 Elementos encontrados:");
      console.log("- loginSection:", loginSection);
      console.log("- adminDashboard:", adminDashboard);

      if (loginSection) {
        loginSection.style.display = "none";
        console.log("✅ Formulário de login ocultado");
      } else {
        console.error("❌ Elemento loginSection não encontrado!");
        alert("Erro: Elemento de login não encontrado!");
        return;
      }

      if (adminDashboard) {
        adminDashboard.style.display = "block";
        console.log("✅ Dashboard admin exibido");
      } else {
        console.error("❌ Elemento adminDashboard não encontrado!");
        alert("Erro: Dashboard admin não encontrado!");
        return;
      }

      sessionStorage.setItem("admin_authenticated", "true");
      console.log("✅ Dashboard admin configurado!");

      // Tentar carregar o dashboard
      try {
        this.loadAdminDashboard();
        console.log("✅ Dashboard carregado com sucesso!");
      } catch (error) {
        console.error("❌ Erro ao carregar dashboard:", error);
      }
    } catch (error) {
      console.error("❌ Erro ao mostrar dashboard admin:", error);
      alert("Erro ao mostrar dashboard: " + error.message);
    }
  }

  // Esconde dashboard admin
  hideAdminDashboard() {
    document.getElementById("loginSection").style.display = "flex";
    document.getElementById("adminDashboard").style.display = "none";
    sessionStorage.removeItem("admin_authenticated");

    // Limpar intervalo de atualização automática
    if (this.autoRefreshInterval) {
      clearInterval(this.autoRefreshInterval);
      this.autoRefreshInterval = null;
      this.isRefreshing = false;
      console.log("🛑 Atualização automática parada");
    }
  }

  // Mostra formulário de login
  showLoginForm() {
    try {
      console.log("🔐 Mostrando formulário de login...");

      const loginSection = document.getElementById("loginSection");
      const adminDashboard = document.getElementById("adminDashboard");

      if (loginSection) {
        loginSection.style.display = "flex";
        console.log("✅ Formulário de login exibido");
      } else {
        console.error("❌ Elemento loginSection não encontrado!");
      }

      if (adminDashboard) {
        adminDashboard.style.display = "none";
        console.log("✅ Dashboard admin ocultado");
      } else {
        console.error("❌ Elemento adminDashboard não encontrado!");
      }

      console.log("✅ Formulário de login configurado!");
    } catch (error) {
      console.error("❌ Erro ao mostrar formulário de login:", error);
    }
  }

  // Carrega serviços
  async loadServices() {
    try {
      console.log("🔄 [loadServices] Carregando serviços...");
      this.services = await this.getServices();
      console.log("📋 [loadServices] Serviços recebidos:", this.services);
      console.log(
        "📋 [loadServices] Quantidade de serviços:",
        this.services?.length,
      );
      console.log(
        "📋 [loadServices] Tipo de this.services:",
        Array.isArray(this.services) ? "Array" : typeof this.services,
      );

      // Garantir que é um array
      if (!Array.isArray(this.services)) {
        console.error(
          "❌ [loadServices] this.services não é um array!",
          this.services,
        );
        this.services = [];
      }

      // Aguardar um pouco para garantir que o DOM está pronto
      await new Promise((resolve) => setTimeout(resolve, 100));

      console.log("🎨 [loadServices] Chamando renderServicesGrid...");
      this.renderServicesGrid();
      console.log("✅ [loadServices] Serviços carregados com sucesso!");
    } catch (error) {
      console.error("❌ [loadServices] Erro ao carregar serviços:", error);
      console.error("❌ [loadServices] Stack:", error.stack);
      // Fallback para localStorage
      const localServices = JSON.parse(
        localStorage.getItem("clinica_services") || "[]",
      );
      this.services = localServices;
      console.log(
        "🔄 [loadServices] Usando serviços do localStorage:",
        localServices.length,
      );
      this.renderServicesGrid();
    }
  }

  // Cria card de serviço
  createServiceCard(service) {
    const card = document.createElement("div");
    card.className = "service-card";
    card.setAttribute("data-service-id", service.id); // Adicionar ID para atualização em tempo real
    card.innerHTML = `
            <div class="service-image">
                <i class="${this.getServiceIcon(service.name)}"></i>
            </div>
            <div class="service-card-content">
                <h4>${service.name}</h4>
                <div class="price">R$ ${this.formatPrice(service.price)}</div>
                <div class="duration">${service.duration} minutos</div>
                <p>${service.description || "Descrição não disponível"}</p>
                <button class="book-btn" onclick="if(window.clinica){window.clinica.openDateSelection(${
                  service.id
                });}else{console.error('clinica não encontrado');}" type="button">
                    <i class="fas fa-calendar-plus"></i> Agendar
                </button>
            </div>
        `;
    return card;
  }

  // Configura validação de data
  setupDateValidation() {
    const dateInput = document.getElementById("date");
    if (dateInput) {
      const today = new Date().toISOString().split("T")[0];
      dateInput.min = today;
      dateInput.addEventListener("change", () => this.updateTimeSlots());
    }
  }

  // Configura horários disponíveis
  setupTimeSlots() {
    const serviceSelect = document.getElementById("service");
    if (serviceSelect) {
      serviceSelect.addEventListener("change", () => this.updateTimeSlots());
    }
  }

  // Atualiza horários disponíveis
  updateTimeSlots() {
    try {
      const serviceSelect = document.getElementById("service");
      const dateInput = document.getElementById("date");
      const timeSelect = document.getElementById("time");

      if (!serviceSelect || !dateInput || !timeSelect) {
        console.warn("⚠️ Elementos de seleção de horário não encontrados");
        return;
      }

      if (!serviceSelect.value || !dateInput.value) {
        console.log("ℹ️ Serviço ou data não selecionados");
        return;
      }

      const selectedService = this.getServiceById(
        parseInt(serviceSelect.value),
      );
      if (!selectedService) {
        console.warn("⚠️ Serviço selecionado não encontrado");
        return;
      }

      const selectedDate = dateInput.value;
      const availableSlots = this.getAvailableTimeSlots(
        selectedDate,
        selectedService.duration,
      );

      console.log(
        `🕐 Horários disponíveis para ${selectedDate}:`,
        availableSlots,
      );

      timeSelect.innerHTML = '<option value="">Selecione um horário</option>';
      availableSlots.forEach((slot) => {
        const option = document.createElement("option");
        option.value = slot;
        option.textContent = slot;
        timeSelect.appendChild(option);
      });
    } catch (error) {
      console.error("❌ Erro ao atualizar horários:", error);
    }
  }

  // Obtém horários disponíveis
  async getAvailableTimeSlots(date, duration) {
    try {
      console.log(
        `🕐 Gerando horários para ${date} com duração ${duration}min`,
      );

      // Verificar se a data está em um período bloqueado
      try {
        const blockedCheck = await fetch(
          `${CONFIG.API_BASE_URL}/api/blocked-periods/check?date=${date}`,
        );
        if (blockedCheck.ok) {
          const blockedData = await blockedCheck.json();
          if (blockedData.is_blocked) {
            console.log(
              `🚫 Data ${date} está bloqueada: ${
                blockedData.blocked_periods[0]?.reason || "Período bloqueado"
              }`,
            );
            return []; // Retornar array vazio - período bloqueado
          }
        }
      } catch (error) {
        console.warn(
          "⚠️ Erro ao verificar períodos bloqueados (continuando):",
          error.message,
        );
        // Continuar mesmo se houver erro na verificação
      }

      const appointments = await this.getAppointments();
      const dateAppointments = appointments.filter((apt) => {
        // Normalizar data do agendamento
        const aptDate = apt.date ? apt.date.split("T")[0] : apt.date;
        return aptDate === date;
      });

      console.log(`📅 Agendamentos para ${date}:`, dateAppointments);

      const slots = [];

      // Verificar dia da semana (0 = Domingo, 1 = Segunda, ..., 6 = Sábado)
      // IMPORTANTE: Usar UTC para evitar problemas de fuso horário
      const dateObj = new Date(date + "T12:00:00Z"); // Usar meio-dia UTC para garantir dia correto
      const dayOfWeek = dateObj.getUTCDay();
      const isSunday = dayOfWeek === 0;
      const isMonday = dayOfWeek === 1;
      const isSaturday = dayOfWeek === 6;
      const isWeekday = dayOfWeek >= 2 && dayOfWeek <= 5; // Terça a Sexta (Segunda fechado)

      // DEBUG: Log detalhado para verificar detecção do dia
      console.log(
        `🔍 DEBUG FRONTEND - Data: ${date}, dayOfWeek: ${dayOfWeek}, isSaturday: ${isSaturday}`,
      );

      // Salão fechado domingo e segunda-feira
      if (isSunday || isMonday) {
        console.log(
          `🚫 Salão fechado - ${isSunday ? "Domingo" : "Segunda-feira"}`,
        );
        return []; // Retornar array vazio - sem horários disponíveis
      }

      // Horários de funcionamento
      // Terça a Sexta: 9h, 11h, 14h, 16h, 18h
      // Sábado: 9h, 11h, 14h
      const morningStart = 9;
      const morningEnd = 11;
      const afternoonStart = 14;
      const afternoonEnd = isSaturday ? 14 : 18; // Sábado só até 14h, semana até 18h
      const interval = 120; // 2 horas por serviço

      const dayName = isSaturday
        ? "Sábado"
        : isWeekday
        ? "Dia útil (Ter-Sex)"
        : "Domingo";
      console.log(`📅 Dia da semana: ${dayName} (${dayOfWeek})`);

      // Período da manhã: 9h-11h (9h e 11h)
      for (let hour = morningStart; hour <= morningEnd; hour += 2) {
        const time = `${hour.toString().padStart(2, "0")}:00`;
        const endTime = this.addMinutes(time, duration);
        const endTimeHour = parseInt(endTime.split(":")[0]);

        // Permitir agendamento às 11h (termina às 13h)
        if (endTimeHour <= 13) {
          const isAvailable = !this.isTimeSlotOccupied(
            date,
            time,
            duration,
            dateAppointments,
          );
          if (isAvailable) {
            slots.push(time);
          }
        }
      }

      // Período da tarde: 14h, 16h, 18h (terça a sexta) ou apenas 14h (sábado)
      if (isSaturday) {
        // Sábado: apenas 14h
        const time = "14:00";
        const endTime = this.addMinutes(time, duration);
        const endTimeHour = parseInt(endTime.split(":")[0]);

        if (endTimeHour <= 16) {
          const isAvailable = !this.isTimeSlotOccupied(
            date,
            time,
            duration,
            dateAppointments,
          );
          if (isAvailable) {
            slots.push(time);
          }
        }
      } else {
        // Terça a Sexta: 14h, 16h, 18h
        for (let hour = afternoonStart; hour <= afternoonEnd; hour += 2) {
          const time = `${hour.toString().padStart(2, "0")}:00`;
          const endTime = this.addMinutes(time, duration);
          const endTimeHour = parseInt(endTime.split(":")[0]);

          // Verificar limite baseado no dia
          const maxEndHour = 20; // Semana termina às 20h
          if (endTimeHour <= maxEndHour) {
            const isAvailable = !this.isTimeSlotOccupied(
              date,
              time,
              duration,
              dateAppointments,
            );
            if (isAvailable) {
              slots.push(time);
            }
          }
        }
      }

      console.log(`✅ ${slots.length} horários disponíveis gerados:`, slots);
      return slots;
    } catch (error) {
      console.error("❌ Erro ao gerar horários disponíveis:", error);
      return [];
    }
  }

  // Verifica se horário está ocupado
  isTimeSlotOccupied(date, startTime, duration, dateAppointments) {
    const startDateTime = new Date(`${date}T${startTime}`);
    const endDateTime = new Date(startDateTime.getTime() + duration * 60000);

    return dateAppointments.some((apt) => {
      const aptStart = new Date(`${apt.date}T${apt.time}`);
      const aptEnd = new Date(aptStart.getTime() + apt.duration * 60000);

      return startDateTime < aptEnd && endDateTime > aptStart;
    });
  }

  // Adiciona minutos a um horário
  addMinutes(time, minutes) {
    const [hours, mins] = time.split(":").map(Number);
    const totalMinutes = hours * 60 + mins + minutes;
    const newHours = Math.floor(totalMinutes / 60);
    const newMins = totalMinutes % 60;
    return `${newHours.toString().padStart(2, "0")}:${newMins
      .toString()
      .padStart(2, "0")}`;
  }

  // Manipula agendamento
  async handleBooking(e) {
    e.preventDefault();
    try {
      console.log("📝 Processando agendamento...");

      const formData = new FormData(e.target);
      const serviceId = parseInt(formData.get("service"));
      const service = this.getServiceById(serviceId);

      if (!service) {
        alert("Serviço não encontrado. Tente novamente.");
        return;
      }

      const appointment = {
        id: Date.now(),
        serviceId: serviceId,
        serviceName: service.name,
        date: formData.get("date"),
        time: formData.get("time"),
        name: formData.get("name"),
        phone: formData.get("phone"),
        notes: formData.get("notes"),
        status: "confirmed",
        duration: service.duration,
        createdAt: new Date().toISOString(),
      };

      console.log("📋 Dados do agendamento:", appointment);

      const result = await this.saveAppointment(appointment);
      // Verificar se result é true (retorno antigo) ou objeto com success (retorno novo)
      if (result === true || (result && result.success)) {
        // Recarregar agendamentos da API para atualizar a lista local
        console.log("🔄 Recarregando agendamentos após salvar...");
        try {
          this.appointments = await this.getAppointments(true);
          console.log(
            "✅ Agendamentos recarregados:",
            this.appointments.length,
          );

          // Atualizar calendário se estiver visível
          const calendarContainer = document.querySelector(
            ".calendar-container",
          );
          if (calendarContainer) {
            console.log("🔄 Atualizando calendário após salvar agendamento...");
            this.generateCalendar();
          }
        } catch (reloadError) {
          console.warn(
            "⚠️ Erro ao recarregar agendamentos (não crítico):",
            reloadError,
          );
        }

        this.showNotification(
          "Agendamento realizado! WhatsApp aberto para enviar a confirmação à empreendedora (Izabela).",
          "success",
          "Parabéns! 🎉",
        );
        e.target.reset();
        this.updateTimeSlots();
        // WhatsApp já foi aberto automaticamente no saveAppointment
      } else {
        const errorMsg =
          result?.error || "Erro ao realizar agendamento. Tente novamente.";
        this.showNotification(errorMsg, "error", "Ops! 😅");
      }
    } catch (error) {
      console.error("❌ Erro ao processar agendamento:", error);
      this.showNotification(
        "Erro ao realizar agendamento. Tente novamente.",
        "error",
        "Ops! 😅",
      );
    }
  }

  // Manipula busca de agendamentos
  async handleSearch(e) {
    e.preventDefault();
    try {
      const phoneInput =
        e.target.searchPhone ||
        e.target.querySelector('input[name="searchPhone"]') ||
        e.target.querySelector('input[type="tel"]') ||
        e.target.querySelector('input[placeholder*="telefone"]') ||
        document.getElementById("searchPhone");

      if (!phoneInput) {
        console.error("❌ Campo de busca por telefone não encontrado!");
        alert("Erro: Campo de telefone não encontrado!");
        return;
      }

      const phone = phoneInput.value;
      if (!phone) {
        alert("Por favor, digite um telefone para buscar!");
        return;
      }

      console.log("🔍 Buscando agendamentos para telefone:", phone);

      const appointments = await this.getAppointmentsByPhone(phone);
      this.displayAppointments(appointments);
    } catch (error) {
      console.error("❌ Erro ao buscar agendamentos:", error);
      alert("Erro ao buscar agendamentos. Tente novamente.");
    }
  }

  // Manipula login admin
  handleLogin(e) {
    try {
      e.preventDefault();
      console.log("🔐 Tentativa de login admin...");

      // Verificar se CONFIG está disponível
      if (!CONFIG) {
        console.error("❌ CONFIG não está definido!");
        alert("Erro: Configuração não carregada!");
        return;
      }

      console.log("✅ CONFIG carregado:", CONFIG);

      const username =
        e.target.username?.value ||
        document.getElementById("adminUsername")?.value ||
        e.target.querySelector('[name="username"]')?.value;
      const password =
        e.target.password?.value ||
        document.getElementById("adminPassword")?.value ||
        e.target.querySelector('[name="password"]')?.value;

      if (!username || !password) {
        console.error("❌ Campos username ou password não encontrados!");
        alert("Erro: Campos de login não encontrados!");
        return;
      }

      console.log("👤 Usuário digitado:", username);
      console.log("🔑 Senha digitada:", password);
      console.log("✅ Usuário esperado:", CONFIG.ADMIN_USERNAME);
      console.log("✅ Senha esperada:", CONFIG.ADMIN_PASSWORD);

      if (
        username === CONFIG.ADMIN_USERNAME &&
        password === CONFIG.ADMIN_PASSWORD
      ) {
        console.log("✅ Credenciais corretas! Mostrando dashboard...");
        this.showAdminDashboard();
        e.target.reset();
      } else {
        console.log("❌ Credenciais incorretas!");
        this.showNotification(
          "Usuário ou senha incorretos!",
          "error",
          "Acesso Negado! 🔒",
        );
      }
    } catch (error) {
      console.error("❌ Erro no login admin:", error);
      alert("Erro no login: " + error.message);
    }
  }

  // Logout admin
  logout() {
    // Limpar intervalo antes de esconder o dashboard
    if (this.autoRefreshInterval) {
      clearInterval(this.autoRefreshInterval);
      this.autoRefreshInterval = null;
      this.isRefreshing = false;
      console.log("🛑 Atualização automática parada no logout");
    }
    this.hideAdminDashboard();
  }

  // Troca de abas
  switchTab(tabName) {
    try {
      console.log(`🔄 Trocando para aba: ${tabName}`);

      // Remove active de todas as abas
      document
        .querySelectorAll(".tab-btn")
        .forEach((btn) => btn.classList.remove("active"));
      document
        .querySelectorAll(".tab-content")
        .forEach((content) => content.classList.remove("active"));

      // Verificar se a aba existe antes de ativar
      const tabButton = document.querySelector(`[data-tab="${tabName}"]`);
      const tabContent = document.getElementById(`${tabName}Tab`);

      if (!tabButton) {
        console.error(`❌ Botão da aba ${tabName} não encontrado`);
        return;
      }

      if (!tabContent) {
        console.error(`❌ Conteúdo da aba ${tabName} não encontrado`);
        return;
      }

      // Ativa aba selecionada
      tabButton.classList.add("active");
      tabContent.classList.add("active");

      // Carrega conteúdo específico da aba
      switch (tabName) {
        case "appointments":
          this.loadAppointmentsTab();
          break;
        case "finances":
          this.loadFinancesTab();
          break;
        case "services":
          this.loadServicesTab();
          break;
        case "blocked-periods":
          this.loadBlockedPeriodsTab();
          break;
        case "clients":
          this.loadClientsTab();
          break;
        default:
          console.warn(`⚠️ Aba desconhecida: ${tabName}`);
      }

      console.log(`✅ Aba ${tabName} ativada com sucesso`);
    } catch (error) {
      console.error(`❌ Erro ao trocar para aba ${tabName}:`, error);
    }
  }

  // Carrega aba de agendamentos
  async loadAppointmentsTab() {
    try {
      console.log("📅 [loadAppointmentsTab] Carregando aba de agendamentos...");

      // Verificar se o container existe
      const container = document.getElementById("appointmentsList");
      console.log(
        "📦 [loadAppointmentsTab] Container encontrado:",
        container ? "✅" : "❌",
      );

      if (!container) {
        console.error(
          "❌ [loadAppointmentsTab] Container appointmentsList não encontrado!",
        );
        // Tentar novamente após um delay
        setTimeout(() => {
          const retryContainer = document.getElementById("appointmentsList");
          if (retryContainer) {
            console.log(
              "✅ [loadAppointmentsTab] Container encontrado na segunda tentativa!",
            );
            this.loadAppointmentsTab();
          } else {
            console.error(
              "❌ [loadAppointmentsTab] Container ainda não encontrado após retry!",
            );
          }
        }, 500);
        return;
      }

      // Forçar atualização dos dados (sem cache)
      console.log("🔄 [loadAppointmentsTab] Buscando agendamentos da API...");
      const appointments = await this.getAppointments(true);
      console.log(
        "📋 [loadAppointmentsTab] Agendamentos recebidos:",
        appointments,
      );
      console.log(
        "📋 [loadAppointmentsTab] Quantidade:",
        appointments?.length || 0,
      );
      console.log(
        "📋 [loadAppointmentsTab] Tipo:",
        Array.isArray(appointments) ? "Array" : typeof appointments,
      );

      // Atualizar na memória
      this.appointments = appointments || [];

      // Exibir na interface
      console.log(
        "🎨 [loadAppointmentsTab] Chamando displayAdminAppointments...",
      );
      console.log(
        "🎨 [loadAppointmentsTab] this.appointments antes de exibir:",
        this.appointments,
      );
      this.displayAdminAppointments(this.appointments || []);

      // Atualizar estatísticas
      console.log("📊 [loadAppointmentsTab] Atualizando estatísticas...");
      await this.updateStatistics();

      console.log(
        "✅ [loadAppointmentsTab] Aba de agendamentos carregada e atualizada",
      );
    } catch (error) {
      console.error(
        "❌ [loadAppointmentsTab] Erro ao carregar aba de agendamentos:",
        error,
      );
      console.error("❌ [loadAppointmentsTab] Stack trace:", error.stack);

      // Fallback para localStorage
      try {
        const localAppointments = JSON.parse(
          localStorage.getItem("clinica_appointments") || "[]",
        );
        console.log(
          "🔄 [loadAppointmentsTab] Usando fallback do localStorage:",
          localAppointments.length,
        );
        this.appointments = localAppointments;
        this.displayAdminAppointments(localAppointments);
      } catch (fallbackError) {
        console.error(
          "❌ [loadAppointmentsTab] Erro no fallback:",
          fallbackError,
        );
        this.displayAdminAppointments([]);
      }
    }
  }

  // Carrega aba de serviços
  async loadServicesTab() {
    try {
      console.log("🔧 Carregando aba de serviços...");
      const services = await this.getServices();
      console.log("📋 Serviços recebidos para exibição:", services);
      this.displayServices(services);
      console.log("✅ Aba de serviços carregada com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao carregar aba de serviços:", error);
      // Fallback para localStorage
      const localServices = JSON.parse(
        localStorage.getItem("clinica_services") || "[]",
      );
      this.displayServices(localServices);
    }
  }

  // Carrega aba de clientes
  async loadClientsTab() {
    try {
      console.log("👥 Carregando aba de clientes...");
      const clients = await this.getClients();
      console.log("📋 Clientes recebidos:", clients);
      this.displayClients(clients);
      console.log("✅ Aba de clientes carregada com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao carregar aba de clientes:", error);
      // Fallback para localStorage
      try {
        const localClients = JSON.parse(
          localStorage.getItem("clinica_clients") || "[]",
        );
        console.log("📱 Usando fallback do localStorage:", localClients.length);
        this.displayClients(localClients);
      } catch (fallbackError) {
        console.error("❌ Erro no fallback do localStorage:", fallbackError);
        this.displayClients([]);
      }
    }
  }

  // Carrega aba de períodos bloqueados
  async loadBlockedPeriodsTab() {
    try {
      console.log(
        "🚫 [loadBlockedPeriodsTab] Carregando aba de períodos bloqueados...",
      );

      const container = document.getElementById("blockedPeriodsList");
      console.log(
        "🔍 [loadBlockedPeriodsTab] Container encontrado:",
        container ? "✅" : "❌",
      );

      if (!container) {
        console.error(
          "❌ [loadBlockedPeriodsTab] Container blockedPeriodsList não encontrado!",
        );
        console.error(
          "❌ [loadBlockedPeriodsTab] Verificando se a aba está visível...",
        );
        const tab = document.getElementById("blocked-periodsTab");
        console.log(
          "🔍 [loadBlockedPeriodsTab] Tab blocked-periodsTab encontrada:",
          tab ? "✅" : "❌",
        );
        if (tab) {
          console.log(
            "🔍 [loadBlockedPeriodsTab] Tab display:",
            window.getComputedStyle(tab).display,
          );
          console.log(
            "🔍 [loadBlockedPeriodsTab] Tab classList:",
            tab.classList.toString(),
          );
        }
        return;
      }

      console.log(
        "🔍 [loadBlockedPeriodsTab] Buscando períodos bloqueados da API...",
      );
      const apiUrl = `${CONFIG.API_BASE_URL}/api/blocked-periods`;
      console.log("🔍 [loadBlockedPeriodsTab] URL da API:", apiUrl);

      // Buscar períodos bloqueados
      const response = await fetch(apiUrl, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      console.log(
        "🔍 [loadBlockedPeriodsTab] Resposta da API - Status:",
        response.status,
      );

      if (response.ok) {
        const blockedPeriods = await response.json();
        console.log(
          `✅ [loadBlockedPeriodsTab] ${blockedPeriods.length} períodos bloqueados encontrados`,
        );
        console.log("📋 [loadBlockedPeriodsTab] Períodos:", blockedPeriods);
        this.displayBlockedPeriods(blockedPeriods);
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.error(
          "❌ [loadBlockedPeriodsTab] Erro ao buscar períodos bloqueados:",
          response.status,
          errorData,
        );
        container.innerHTML =
          '<p class="text-center">Erro ao carregar períodos bloqueados.</p>';
      }

      // Configurar botão de adicionar
      const addBtn = document.getElementById("addBlockedPeriodBtn");
      console.log(
        "🔍 [loadBlockedPeriodsTab] Botão addBlockedPeriodBtn encontrado:",
        addBtn ? "✅" : "❌",
      );
      if (addBtn) {
        addBtn.onclick = () => {
          console.log(
            "🔘 [loadBlockedPeriodsTab] Botão adicionar bloqueio clicado!",
          );
          this.openBlockedPeriodModal();
        };
        console.log(
          "✅ [loadBlockedPeriodsTab] Event listener configurado no botão",
        );
      } else {
        console.warn(
          "⚠️ [loadBlockedPeriodsTab] Botão addBlockedPeriodBtn não encontrado!",
        );
      }

      console.log(
        "✅ [loadBlockedPeriodsTab] Aba de períodos bloqueados carregada com sucesso!",
      );
    } catch (error) {
      console.error(
        "❌ [loadBlockedPeriodsTab] Erro ao carregar aba de períodos bloqueados:",
        error,
      );
      console.error("❌ [loadBlockedPeriodsTab] Stack trace:", error.stack);
      const container = document.getElementById("blockedPeriodsList");
      if (container) {
        container.innerHTML =
          '<p class="text-center">Erro ao carregar períodos bloqueados.</p>';
      }
    }
  }

  // Exibe períodos bloqueados
  displayBlockedPeriods(blockedPeriods) {
    const container = document.getElementById("blockedPeriodsList");
    if (!container) return;

    if (!blockedPeriods || blockedPeriods.length === 0) {
      container.innerHTML =
        '<p class="text-center">Nenhum período bloqueado cadastrado.</p>';
      return;
    }

    container.innerHTML = blockedPeriods
      .map((period) => {
        const startDate = new Date(period.start_date).toLocaleDateString(
          "pt-BR",
        );
        const endDate = new Date(period.end_date).toLocaleDateString("pt-BR");
        const isRange = period.start_date !== period.end_date;

        return `
        <div class="blocked-period-item">
          <div class="blocked-period-info">
            <h4>${isRange ? `${startDate} a ${endDate}` : startDate}</h4>
            <p><strong>Motivo:</strong> ${
              period.reason || "Sem motivo especificado"
            }</p>
            <p><small>Criado em: ${new Date(
              period.created_at,
            ).toLocaleDateString("pt-BR")}</small></p>
          </div>
          <div class="blocked-period-actions">
            <button class="btn-danger" onclick="clinica.deleteBlockedPeriod(${
              period.id
            })" title="Remover bloqueio">
              🗑️ Remover
            </button>
          </div>
        </div>
      `;
      })
      .join("");
  }

  // Abre modal para criar período bloqueado
  openBlockedPeriodModal() {
    const modal = document.createElement("div");
    modal.className = "modal";
    modal.id = "blockedPeriodModal";
    modal.innerHTML = `
      <div class="modal-content">
        <span class="close" onclick="this.closest('.modal').remove()">&times;</span>
        <h3>🚫 Novo Período Bloqueado</h3>
        <form id="blockedPeriodForm">
          <div class="form-group">
            <label for="blockedStartDate">Data Inicial:</label>
            <input type="date" id="blockedStartDate" required />
          </div>
          <div class="form-group">
            <label for="blockedEndDate">Data Final:</label>
            <input type="date" id="blockedEndDate" required />
          </div>
          <div class="form-group">
            <label for="blockedReason">Motivo:</label>
            <textarea id="blockedReason" rows="3" placeholder="Ex: Manutenção, Feriado, Férias..."></textarea>
          </div>
          <button type="submit" class="btn-primary">Salvar Bloqueio</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);
    modal.style.display = "block";

    const form = document.getElementById("blockedPeriodForm");
    form.onsubmit = async (e) => {
      e.preventDefault();
      const startDate = document.getElementById("blockedStartDate").value;
      const endDate = document.getElementById("blockedEndDate").value;
      const reason =
        document.getElementById("blockedReason").value || "Período bloqueado";

      try {
        const response = await fetch(
          `${CONFIG.API_BASE_URL}/api/blocked-periods`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              start_date: startDate,
              end_date: endDate,
              reason,
            }),
          },
        );

        if (response.ok) {
          this.showNotification(
            "Período bloqueado criado com sucesso!",
            "success",
          );
          modal.remove();
          await this.loadBlockedPeriodsTab();
        } else {
          const error = await response.json();
          alert("Erro: " + (error.error || "Erro ao criar bloqueio"));
        }
      } catch (error) {
        console.error("❌ Erro ao criar período bloqueado:", error);
        alert("Erro ao criar período bloqueado: " + error.message);
      }
    };
  }

  // Remove período bloqueado
  async deleteBlockedPeriod(id) {
    if (!confirm("Tem certeza que deseja remover este bloqueio?")) return;

    try {
      const response = await fetch(
        `${CONFIG.API_BASE_URL}/api/blocked-periods/${id}`,
        {
          method: "DELETE",
        },
      );

      if (response.ok) {
        this.showNotification("Bloqueio removido com sucesso!", "success");
        await this.loadBlockedPeriodsTab();
      } else {
        const error = await response.json();
        alert("Erro: " + (error.error || "Erro ao remover bloqueio"));
      }
    } catch (error) {
      console.error("❌ Erro ao remover período bloqueado:", error);
      alert("Erro ao remover bloqueio: " + error.message);
    }
  }

  // Carrega aba de finanças
  async loadFinancesTab() {
    try {
      console.log("💰 Carregando painel financeiro...");

      // Verificar se todos os elementos DOM necessários existem
      const requiredElements = [
        "financePeriod",
        "financeStartDate",
        "financeEndDate",
        "updateFinanceBtn",
        "revenueChart",
        "servicesChart",
        "dailyBreakdownBody",
      ];

      const missingElements = requiredElements.filter(
        (id) => !document.getElementById(id),
      );

      if (missingElements.length > 0) {
        console.error(
          "❌ Elementos DOM necessários não encontrados:",
          missingElements,
        );
        return;
      }

      // Configurar filtros de período
      this.setupFinanceFilters();

      // Carregar dados financeiros para o período atual
      console.log("🔄 Carregando dados financeiros para hoje...");
      await this.loadFinancialData("today");

      // Configurar gráficos
      console.log("🔄 Configurando gráficos financeiros...");
      this.setupFinanceCharts();

      console.log("✅ Painel financeiro carregado com sucesso");
    } catch (error) {
      console.error("❌ Erro ao carregar painel financeiro:", error);
    }
  }

  // Configura filtros financeiros
  setupFinanceFilters() {
    const periodSelect = document.getElementById("financePeriod");
    const startDateInput = document.getElementById("financeStartDate");
    const endDateInput = document.getElementById("financeEndDate");
    const updateBtn = document.getElementById("updateFinanceBtn");

    if (periodSelect) {
      periodSelect.addEventListener("change", async (e) => {
        const period = e.target.value;
        if (period === "custom") {
          startDateInput.style.display = "inline-block";
          endDateInput.style.display = "inline-block";
        } else {
          startDateInput.style.display = "none";
          endDateInput.style.display = "none";
          await this.loadFinancialData(period);
        }
      });
    }

    if (updateBtn) {
      updateBtn.addEventListener("click", async () => {
        const period = periodSelect.value;
        if (period === "custom") {
          const startDate = startDateInput.value;
          const endDate = endDateInput.value;
          if (startDate && endDate) {
            await this.loadFinancialData("custom", startDate, endDate);
          }
        } else {
          await this.loadFinancialData(period);
        }
      });
    }
  }

  // Carrega dados financeiros
  async loadFinancialData(period, startDate = null, endDate = null) {
    try {
      console.log(`💰 Carregando dados financeiros para período: ${period}`);

      const appointments = await this.getAppointments();
      const services = await this.getServices();

      console.log(
        `📊 Dados carregados: ${appointments.length} agendamentos, ${services.length} serviços`,
      );
      console.log("📋 Agendamentos:", appointments);
      console.log("🔧 Serviços:", services);

      // Verificar se os dados estão disponíveis
      if (!appointments || appointments.length === 0) {
        console.warn(
          "⚠️ Nenhum agendamento encontrado para análise financeira",
        );
        this.updateFinancialUI(
          {
            totalRevenue: 0,
            totalAppointments: 0,
            averageTicket: 0,
            topService: "-",
            topRevenue: 0,
          },
          "Nenhum dado",
        );
        return;
      }

      if (!services || services.length === 0) {
        console.warn("⚠️ Nenhum serviço encontrado para análise financeira");
        this.updateFinancialUI(
          {
            totalRevenue: 0,
            totalAppointments: 0,
            averageTicket: 0,
            topService: "-",
            topRevenue: 0,
          },
          "Nenhum dado",
        );
        return;
      }

      let filteredAppointments = [];
      let periodLabel = "";

      // Filtrar agendamentos por período
      // INCLUI: confirmed (confirmados) + completed (concluídos)
      // Isso garante que tanto agendamentos ativos quanto concluídos sejam contabilizados
      console.log(`🔍 Filtrando agendamentos para período: ${period}`);
      switch (period) {
        case "today":
          const today = new Date().toISOString().split("T")[0];
          filteredAppointments = appointments.filter((apt) => {
            // Normalizar data do agendamento (pode vir como ISO string)
            const aptDate = apt.date ? apt.date.split("T")[0] : apt.date;
            return (
              aptDate === today &&
              (this.normalizeStatus(apt.status) === "confirmed" ||
                this.normalizeStatus(apt.status) === "completed")
            );
          });
          periodLabel = "Hoje";
          console.log(
            `📅 Hoje (${today}): ${filteredAppointments.length} agendamentos encontrados`,
          );
          break;

        case "week":
          const weekStart = new Date();
          weekStart.setDate(weekStart.getDate() - weekStart.getDay());
          weekStart.setHours(0, 0, 0, 0);
          const weekEnd = new Date(weekStart);
          weekEnd.setDate(weekStart.getDate() + 6);
          weekEnd.setHours(23, 59, 59, 999);

          filteredAppointments = appointments.filter((apt) => {
            // Normalizar data do agendamento (pode vir como ISO string)
            const aptDateStr = apt.date ? apt.date.split("T")[0] : apt.date;
            const aptDate = new Date(aptDateStr + "T12:00:00Z");
            return (
              aptDate >= weekStart &&
              aptDate <= weekEnd &&
              (this.normalizeStatus(apt.status) === "confirmed" ||
                this.normalizeStatus(apt.status) === "completed")
            );
          });
          periodLabel = "Esta Semana";
          console.log(
            `📅 Esta Semana: ${filteredAppointments.length} agendamentos encontrados`,
          );
          break;

        case "month":
          const now = new Date();
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
          monthStart.setHours(0, 0, 0, 0);
          const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
          monthEnd.setHours(23, 59, 59, 999);

          filteredAppointments = appointments.filter((apt) => {
            // Normalizar data do agendamento (pode vir como ISO string)
            const aptDateStr = apt.date ? apt.date.split("T")[0] : apt.date;
            const aptDate = new Date(aptDateStr + "T12:00:00Z");
            return (
              aptDate >= monthStart &&
              aptDate <= monthEnd &&
              (this.normalizeStatus(apt.status) === "confirmed" ||
                this.normalizeStatus(apt.status) === "completed")
            );
          });
          periodLabel = "Este Mês";
          console.log(
            `📅 Este Mês: ${filteredAppointments.length} agendamentos encontrados`,
          );
          break;

        case "custom":
          if (startDate && endDate) {
            filteredAppointments = appointments.filter((apt) => {
              // Normalizar data do agendamento (pode vir como ISO string)
              const aptDate = apt.date ? apt.date.split("T")[0] : apt.date;
              return (
                aptDate >= startDate &&
                aptDate <= endDate &&
                (this.normalizeStatus(apt.status) === "confirmed" ||
                  this.normalizeStatus(apt.status) === "completed")
              );
            });
            periodLabel = `${startDate} a ${endDate}`;
            console.log(
              `📅 Período Personalizado (${startDate} a ${endDate}): ${filteredAppointments.length} agendamentos encontrados`,
            );
          }
          break;
      }

      // Calcular métricas financeiras
      console.log(
        `📊 Calculando métricas para ${filteredAppointments.length} agendamentos`,
      );
      const financialMetrics = this.calculateFinancialMetrics(
        filteredAppointments,
        services,
      );

      console.log("💰 Métricas calculadas:", financialMetrics);

      // Atualizar interface
      console.log("🔄 Atualizando interface financeira...");
      this.updateFinancialUI(financialMetrics, periodLabel);

      // Atualizar gráficos
      console.log("🔄 Atualizando gráficos financeiros...");
      this.updateFinanceCharts(filteredAppointments, services);

      // Atualizar tabela de detalhamento
      console.log("🔄 Atualizando tabela de detalhamento diário...");
      this.updateDailyBreakdown(filteredAppointments, services);

      console.log("✅ Dados financeiros carregados com sucesso");
    } catch (error) {
      console.error("❌ Erro ao carregar dados financeiros:", error);
      // Mostrar mensagem de erro na interface
      this.updateFinancialUI(
        {
          totalRevenue: 0,
          totalAppointments: 0,
          averageTicket: 0,
          topService: "-",
          topRevenue: 0,
        },
        "Erro ao carregar",
      );
    }
  }

  // Calcula métricas financeiras
  calculateFinancialMetrics(appointments, services) {
    console.log("🧮 Calculando métricas financeiras...");
    console.log("📋 Agendamentos recebidos:", appointments);
    console.log("🔧 Serviços recebidos:", services);

    let totalRevenue = 0;
    let totalAppointments = appointments.length;
    let serviceRevenue = {};

    appointments.forEach((apt) => {
      console.log(
        `🔍 Processando agendamento ${apt.id}: service_id=${apt.service_id}, status=${apt.status}`,
      );
      const service = services.find((s) => s.id == apt.service_id);
      if (service && service.price) {
        const price = parseFloat(service.price) || 0;
        console.log(`✅ Serviço encontrado: ${service.name} - R$ ${price}`);
        totalRevenue += price;

        if (!serviceRevenue[service.name]) {
          serviceRevenue[service.name] = 0;
        }
        serviceRevenue[service.name] += price;
      } else {
        console.warn(
          `⚠️ Serviço não encontrado para agendamento ${apt.id}: service_id=${apt.service_id}`,
        );
        console.log(
          "🔧 Serviços disponíveis:",
          services.map((s) => `${s.id}: ${s.name}`),
        );
      }
    });

    const averageTicket =
      totalAppointments > 0 ? totalRevenue / totalAppointments : 0;

    // Encontrar serviço mais lucrativo
    let topService = "-";
    let topRevenue = 0;

    Object.entries(serviceRevenue).forEach(([serviceName, revenue]) => {
      if (revenue > topRevenue) {
        topRevenue = revenue;
        topService = serviceName;
      }
    });

    return {
      totalRevenue,
      totalAppointments,
      averageTicket,
      topService,
      serviceRevenue,
    };
  }

  // Atualiza interface financeira
  updateFinancialUI(metrics, periodLabel) {
    console.log("🔄 Atualizando interface financeira:", metrics);

    const totalRevenueEl = document.getElementById("totalRevenue");
    const totalAppointmentsEl = document.getElementById("totalAppointments");
    const averageTicketEl = document.getElementById("averageTicket");
    const topServiceEl = document.getElementById("topService");

    if (totalRevenueEl) {
      const revenue = this.formatPrice(metrics.totalRevenue);
      totalRevenueEl.textContent = `R$ ${revenue}`;
    } else {
      console.warn("⚠️ Elemento totalRevenue não encontrado");
    }

    if (totalAppointmentsEl) {
      totalAppointmentsEl.textContent = metrics.totalAppointments || 0;
    } else {
      console.warn("⚠️ Elemento totalAppointments não encontrado");
    }

    if (averageTicketEl) {
      const avgTicket = this.formatPrice(metrics.averageTicket);
      averageTicketEl.textContent = `R$ ${avgTicket}`;
    } else {
      console.warn("⚠️ Elemento averageTicket não encontrado");
    }

    if (topServiceEl) {
      topServiceEl.textContent = metrics.topService;
    } else {
      console.warn("⚠️ Elemento topService não encontrado");
    }

    // Atualizar labels de período
    const revenuePeriodEl = document.getElementById("revenuePeriod");
    const appointmentsPeriodEl = document.getElementById("appointmentsPeriod");
    const topServicePeriodEl = document.getElementById("topServicePeriod");
    const ticketPeriodEl = document.getElementById("ticketPeriod");

    if (revenuePeriodEl) revenuePeriodEl.textContent = periodLabel;
    if (appointmentsPeriodEl) appointmentsPeriodEl.textContent = periodLabel;
    if (topServicePeriodEl) topServicePeriodEl.textContent = periodLabel;
    if (ticketPeriodEl) ticketPeriodEl.textContent = periodLabel;

    console.log("✅ Interface financeira atualizada com sucesso");
  }

  // Configura gráficos financeiros
  setupFinanceCharts() {
    // Gráfico de receita por período
    const revenueCtx = document.getElementById("revenueChart");
    if (revenueCtx) {
      this.revenueChart = new Chart(revenueCtx, {
        type: "line",
        data: {
          labels: [],
          datasets: [
            {
              label: "Receita (R$)",
              data: [],
              borderColor: "#667eea",
              backgroundColor: "rgba(102, 126, 234, 0.1)",
              fill: true,
            },
          ],
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              position: "top",
            },
          },
          scales: {
            y: {
              beginAtZero: true,
            },
          },
        },
      });
    }

    // Gráfico de serviços por lucratividade
    const servicesCtx = document.getElementById("servicesChart");
    if (servicesCtx) {
      this.servicesChart = new Chart(servicesCtx, {
        type: "doughnut",
        data: {
          labels: [],
          datasets: [
            {
              data: [],
              backgroundColor: [
                "#667eea",
                "#764ba2",
                "#f093fb",
                "#f5576c",
                "#4facfe",
              ],
            },
          ],
        },
        options: {
          responsive: true,
          plugins: {
            legend: {
              position: "bottom",
            },
          },
        },
      });
    }
  }

  // Atualiza gráficos financeiros
  updateFinanceCharts(appointments, services) {
    if (this.revenueChart) {
      // Agrupar receita por data
      const revenueByDate = {};
      appointments.forEach((apt) => {
        const service = services.find((s) => s.id == apt.service_id);
        if (service && service.price) {
          const price = parseFloat(service.price) || 0;
          if (!revenueByDate[apt.date]) {
            revenueByDate[apt.date] = 0;
          }
          revenueByDate[apt.date] += price;
        }
      });

      const dates = Object.keys(revenueByDate).sort();
      const revenues = dates.map((date) => revenueByDate[date]);

      this.revenueChart.data.labels = dates.map((date) =>
        new Date(date).toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
        }),
      );
      this.revenueChart.data.datasets[0].data = revenues;
      this.revenueChart.update();
    }

    if (this.servicesChart) {
      // Calcular receita por serviço
      const serviceRevenue = {};
      appointments.forEach((apt) => {
        const service = services.find((s) => s.id == apt.service_id);
        if (service && service.price) {
          const price = parseFloat(service.price) || 0;
          if (!serviceRevenue[service.name]) {
            serviceRevenue[service.name] = 0;
          }
          serviceRevenue[service.name] += price;
        }
      });

      const serviceNames = Object.keys(serviceRevenue);
      const serviceRevenues = Object.values(serviceRevenue);

      this.servicesChart.data.labels = serviceNames;
      this.servicesChart.data.datasets[0].data = serviceRevenues;
      this.servicesChart.update();
    }
  }

  // Atualiza tabela de detalhamento diário
  updateDailyBreakdown(appointments, services) {
    try {
      const tbody = document.getElementById("dailyBreakdownBody");
      if (!tbody) {
        console.warn("⚠️ Container de detalhamento diário não encontrado");
        return;
      }

      if (!appointments || appointments.length === 0) {
        tbody.innerHTML =
          '<tr><td colspan="5" class="text-center">Nenhum agendamento encontrado</td></tr>';
        return;
      }

      if (!services || services.length === 0) {
        tbody.innerHTML =
          '<tr><td colspan="5" class="text-center">Nenhum serviço encontrado</td></tr>';
        return;
      }

      // Agrupar por data
      const dailyData = {};
      appointments.forEach((apt) => {
        const service = services.find((s) => s.id == apt.service_id);
        if (service && service.price) {
          const price = parseFloat(service.price) || 0;
          if (!dailyData[apt.date]) {
            dailyData[apt.date] = {
              appointments: 0,
              revenue: 0,
              services: new Set(),
            };
          }
          dailyData[apt.date].appointments++;
          dailyData[apt.date].revenue += price;
          dailyData[apt.date].services.add(service.name);
        }
      });

      // Limpar tabela
      tbody.innerHTML = "";

      // Preencher com dados
      Object.entries(dailyData)
        .sort(([a], [b]) => new Date(a) - new Date(b))
        .forEach(([date, data]) => {
          const row = document.createElement("tr");
          const avgTicket =
            data.appointments > 0 ? data.revenue / data.appointments : 0;

          row.innerHTML = `
          <td>${new Date(date).toLocaleDateString("pt-BR")}</td>
          <td>${data.appointments}</td>
          <td>R$ ${this.formatPrice(data.revenue)}</td>
          <td>R$ ${this.formatPrice(avgTicket)}</td>
          <td>${Array.from(data.services).join(", ")}</td>
        `;

          tbody.appendChild(row);
        });

      console.log("✅ Detalhamento diário atualizado com sucesso");
    } catch (error) {
      console.error("❌ Erro ao atualizar detalhamento diário:", error);
      const tbody = document.getElementById("dailyBreakdownBody");
      if (tbody) {
        tbody.innerHTML =
          '<tr><td colspan="5" class="text-center">Erro ao carregar dados</td></tr>';
      }
    }
  }

  // Atualiza estatísticas
  async updateStatistics() {
    try {
      console.log("📊 Atualizando estatísticas...");

      const appointments = await this.getAppointments();
      const clients = await this.getClients();

      // Forçar busca de serviços diretamente do banco no admin
      let services;
      if (window.location.pathname.includes("admin.html")) {
        console.log(
          "🔍 Admin detectado - buscando serviços diretamente do banco...",
        );
        try {
          const response = await fetch(`${CONFIG.API_BASE_URL}/api/services`);
          if (response.ok) {
            services = await response.json();
            console.log(
              `✅ ${services.length} serviços carregados diretamente do banco`,
            );
          } else {
            console.warn("⚠️ Erro ao buscar serviços do banco, usando cache");
            services = await this.getServices();
          }
        } catch (error) {
          console.warn("⚠️ Erro ao buscar serviços do banco:", error);
          services = await this.getServices();
        }
      } else {
        services = await this.getServices();
      }

      // Verificar e marcar agendamentos passados como concluídos APENAS no admin
      if (window.location.pathname.includes("admin.html")) {
        await this.autoCompletePastAppointments(appointments);
      }

      // Rebuscar agendamentos atualizados
      const updatedAppointments = await this.getAppointments();

      console.log("📋 Dados para estatísticas:", {
        appointments: updatedAppointments.length,
        clients: clients.length,
        services: services.length,
      });

      const today = new Date().toISOString().split("T")[0];

      // Contar TODOS os agendamentos de hoje (independente do status)
      const todayAppointments = updatedAppointments.filter(
        (apt) => apt.date === today,
      );

      // Contar agendamentos confirmados de hoje
      const todayConfirmedAppointments = updatedAppointments.filter(
        (apt) => apt.date === today && apt.status === "confirmed",
      );

      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      // Contar TODOS os agendamentos da semana (independente do status)
      const weekAppointments = updatedAppointments.filter((apt) => {
        const aptDate = new Date(apt.date);
        return aptDate >= weekStart && aptDate <= weekEnd;
      });

      // Contar agendamentos confirmados da semana
      const weekConfirmedAppointments = updatedAppointments.filter((apt) => {
        const aptDate = new Date(apt.date);
        const aptStatus = this.normalizeStatus(apt.status);
        return (
          aptDate >= weekStart &&
          aptDate <= weekEnd &&
          (aptStatus === "confirmed" || aptStatus === "completed")
        );
      });

      // Atualizar elementos da interface
      // Atualizar elementos da interface
      const todayCountEl = document.getElementById("todayCount");
      const weekCountEl = document.getElementById("weekCount");
      const totalClientsEl = document.getElementById("totalClients");
      const totalServicesEl = document.getElementById("totalServices");

      // Verificar se todos os elementos existem antes de atualizar
      const requiredElements = [
        { element: todayCountEl, id: "todayCount" },
        { element: weekCountEl, id: "weekCount" },
        { element: totalClientsEl, id: "totalClients" },
        { element: totalServicesEl, id: "totalServices" },
      ];

      const missingElements = requiredElements.filter((item) => !item.element);

      if (missingElements.length > 0) {
        console.warn(
          "⚠️ Elementos de estatísticas não encontrados:",
          missingElements.map((item) => item.id),
        );
      }

      // Mostrar total de agendamentos (não apenas confirmados)
      if (todayCountEl) todayCountEl.textContent = todayAppointments.length;
      if (weekCountEl) weekCountEl.textContent = weekAppointments.length;
      if (totalClientsEl) totalClientsEl.textContent = clients.length;
      if (totalServicesEl) totalServicesEl.textContent = services.length;

      // Log detalhado para debug
      console.log("📊 Estatísticas calculadas:", {
        hoje: {
          total: todayAppointments.length,
          confirmados: todayConfirmedAppointments.length,
          agendamentos: todayAppointments,
        },
        semana: {
          total: weekAppointments.length,
          confirmados: weekConfirmedAppointments.length,
          agendamentos: weekAppointments,
        },
      });

      console.log("✅ Estatísticas atualizadas com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao atualizar estatísticas:", error);
    }
  }

  // Força atualização de serviços no admin
  async forceUpdateServicesInAdmin() {
    try {
      console.log("🔄 Forçando atualização de serviços no admin...");

      if (!window.location.pathname.includes("admin.html")) {
        console.log("ℹ️ Não é página admin, pulando atualização forçada");
        return;
      }

      // Buscar serviços diretamente do banco
      const response = await fetch(`${CONFIG.API_BASE_URL}/api/services`);
      if (!response.ok) {
        throw new Error(`Erro HTTP: ${response.status}`);
      }

      const services = await response.json();
      console.log(`✅ ${services.length} serviços carregados do banco`);

      // Atualizar cache local
      this.services = services;
      localStorage.setItem("clinica_services", JSON.stringify(services));

      // Atualizar contador na interface
      const totalServicesEl = document.getElementById("totalServices");
      if (totalServicesEl) {
        totalServicesEl.textContent = services.length;
        console.log(`✅ Contador de serviços atualizado: ${services.length}`);
      }

      return services;
    } catch (error) {
      console.error("❌ Erro ao forçar atualização de serviços:", error);
      throw error;
    }
  }

  // Verifica e marca automaticamente agendamentos passados como concluídos
  // IMPORTANTE: Agendamentos concluídos automaticamente são visíveis APENAS no admin
  // Clientes NÃO verão agendamentos concluídos em seu dashboard
  async autoCompletePastAppointments(appointments) {
    try {
      console.log(
        "⏰ Verificando agendamentos passados para marcar como concluídos...",
      );

      const now = new Date();
      const currentTime = now.getHours() * 60 + now.getMinutes(); // Tempo atual em minutos
      const today = now.toISOString().split("T")[0];

      let updatedCount = 0;

      for (const appointment of appointments) {
        // Verificar agendamentos confirmados ou sem status definido
        const appointmentStatus = this.normalizeStatus(appointment.status);
        if (appointmentStatus === "confirmed" || !appointment.status) {
          // Se não tem status, definir como "confirmed" para processamento
          if (!appointment.status) {
            console.log(
              `⚠️ Agendamento sem status encontrado, definindo como confirmado: ${appointment.name}`,
            );
            appointment.status = "confirmed";
            // Salvar a mudança
            await this.changeAppointmentStatus(appointment.id, "confirmed");
          }
          const appointmentDate = new Date(appointment.date);
          const isToday = appointment.date === today;
          const isPastDay = appointmentDate < new Date(today);

          // Se for hoje, verificar horário
          if (isToday) {
            const [hours, minutes] = appointment.time.split(":").map(Number);
            const appointmentTime = hours * 60 + minutes;

            // Se o horário já passou (com margem de 30 minutos para o serviço)
            if (currentTime > appointmentTime + 30) {
              console.log(
                `✅ Marcando agendamento de hoje como concluído: ${appointment.name} - ${appointment.time}`,
              );

              // IMPORTANTE: Marcar como concluído - será visível APENAS no admin
              // Clientes NÃO verão agendamentos concluídos em seu dashboard
              await this.changeAppointmentStatus(appointment.id, "completed");
              updatedCount++;
            }
          }
          // Se for dia passado, marcar como concluído automaticamente
          else if (isPastDay) {
            console.log(
              `✅ Marcando agendamento de dia passado como concluído: ${appointment.name} - ${appointment.date} ${appointment.time}`,
            );

            // IMPORTANTE: Marcar como concluído - será visível APENAS no admin
            // Clientes NÃO verão agendamentos concluídos em seu dashboard
            await this.changeAppointmentStatus(appointment.id, "completed");
            updatedCount++;
          }
        }
      }

      if (updatedCount > 0) {
        console.log(
          `🎯 ${updatedCount} agendamentos marcados automaticamente como concluídos`,
        );

        // Mostrar notificação visual APENAS no painel admin
        if (window.location.pathname.includes("admin.html")) {
          this.showAutoCompletionNotification(updatedCount);
          await this.loadAdminDashboard();
        }

        // Atualizar interface do cliente se estiver logado
        if (localStorage.getItem("loggedClient")) {
          await this.refreshClientDashboard();
        }
      } else {
        console.log(
          "✅ Nenhum agendamento passado encontrado para marcar como concluído",
        );
      }

      return updatedCount;
    } catch (error) {
      console.error("❌ Erro ao verificar agendamentos passados:", error);
      return 0;
    }
  }

  // Mostra notificação de agendamentos marcados automaticamente como concluídos
  // NOTA: Estes agendamentos são visíveis APENAS no admin, não para clientes
  showAutoCompletionNotification(count) {
    try {
      // Criar notificação
      const notification = document.createElement("div");
      notification.className = "auto-completion-notification";
      notification.innerHTML = `
        <div class="notification-content">
          <span class="notification-icon">✅</span>
          <span class="notification-text">
            ${count} agendamento${count > 1 ? "s" : ""} marcado${
        count > 1 ? "s" : ""
      } automaticamente como concluído${count > 1 ? "s" : ""}
          </span>
          <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
        </div>
      `;

      // Adicionar ao body
      document.body.appendChild(notification);

      // Remover automaticamente após 5 segundos
      setTimeout(() => {
        if (notification.parentElement) {
          notification.remove();
        }
      }, 5000);

      console.log("🔔 Notificação de conclusão automática exibida");
    } catch (error) {
      console.error("❌ Erro ao mostrar notificação:", error);
    }
  }

  // Filtra agendamentos
  async filterAppointments() {
    const filterStatus = document.getElementById("filterStatus").value;
    const filterDate = document.getElementById("filterDate").value;
    const filterService = document.getElementById("filterService").value;
    const searchTerm = document
      .getElementById("searchAppointment")
      .value.toLowerCase();

    let appointments = await this.getAppointments();

    // Filtro por status
    if (filterStatus) {
      if (filterStatus === "today") {
        const today = new Date().toISOString().split("T")[0];
        appointments = appointments.filter((apt) => apt.date === today);
      } else {
        appointments = appointments.filter(
          (apt) => apt.status === filterStatus,
        );
      }
    }

    // Filtro por data
    if (filterDate) {
      appointments = appointments.filter((apt) => apt.date === filterDate);
    }

    // Filtro por serviço
    if (filterService) {
      appointments = appointments.filter(
        (apt) => apt.serviceId === parseInt(filterService),
      );
    }

    // Filtro por busca
    if (searchTerm) {
      appointments = appointments.filter(
        (apt) =>
          apt.name.toLowerCase().includes(searchTerm) ||
          apt.phone.includes(searchTerm),
      );
    }

    this.displayAdminAppointments(appointments);
  }

  // Filtra clientes
  async filterClients() {
    const searchTerm = document
      .getElementById("searchClient")
      .value.toLowerCase();
    let clients = await this.getClients();

    if (searchTerm) {
      clients = clients.filter(
        (client) =>
          client.name.toLowerCase().includes(searchTerm) ||
          client.phone.includes(searchTerm),
      );
    }

    this.displayClients(clients);
  }

  // Popula filtro de serviços
  async populateServiceFilter() {
    try {
      console.log("🔍 Populando filtro de serviços...");
      const services = await this.getServices();
      const filterService = document.getElementById("filterService");

      if (!filterService) {
        console.warn("⚠️ Filtro de serviços não encontrado");
        return;
      }

      console.log("📋 Serviços para filtro:", services);

      filterService.innerHTML = '<option value="">Todos os serviços</option>';

      if (services && Array.isArray(services)) {
        services.forEach((service) => {
          const option = document.createElement("option");
          option.value = service.id;
          option.textContent = service.name || "Serviço sem nome";
          filterService.appendChild(option);
        });
        console.log(`✅ ${services.length} opções adicionadas ao filtro`);
      } else {
        console.warn("⚠️ Nenhum serviço disponível para o filtro");
      }
    } catch (error) {
      console.error("❌ Erro ao popular filtro de serviços:", error);
    }
  }

  // Abre modal de serviço
  openServiceModal(service = null) {
    console.log("🔧 Abrindo modal de serviço:", service);

    const modal = document.getElementById("serviceModal");
    const modalTitle = document.getElementById("modalTitle");
    const form = document.getElementById("serviceForm");

    if (!modal || !modalTitle || !form) {
      console.error("❌ Elementos do modal não encontrados!");
      return;
    }

    if (service && typeof service === "object") {
      // Editar serviço existente
      console.log("✏️ Editando serviço:", service);
      modalTitle.textContent = "Editar Serviço";
      form.serviceId.value = service.id || "";
      form.serviceName.value = service.name || "";
      form.serviceDuration.value = service.duration || "";
      form.servicePrice.value = service.price || "";
      form.serviceDescription.value = service.description || "";

      // Adicionar preview em tempo real e atualização automática
      this.setupRealTimePreview(service);
    } else {
      // Novo serviço
      console.log("➕ Criando novo serviço");
      modalTitle.textContent = "Novo Serviço";
      form.reset();
      form.serviceId.value = "";

      // Remover preview em tempo real para novos serviços
      this.removeRealTimePreview();
    }

    modal.style.display = "block";

    // Adicionar evento de fechar
    const closeBtn = modal.querySelector(".close");
    if (closeBtn) {
      closeBtn.onclick = () => this.closeServiceModal();
    }
  }

  // Fecha modal
  closeServiceModal() {
    const modal = document.getElementById("serviceModal");
    if (modal) {
      modal.style.display = "none";
      // Limpar formulário
      const form = document.getElementById("serviceForm");
      if (form) {
        form.reset();
      }
      // Remover preview em tempo real
      this.removeRealTimePreview();
    }
  }

  // Configura preview em tempo real para edição de serviços
  setupRealTimePreview(originalService) {
    console.log("🎯 Configurando preview em tempo real para:", originalService);

    const form = document.getElementById("serviceForm");
    if (!form) return;

    // Criar área de preview
    this.createPreviewArea(originalService);

    // Adicionar listeners para mudanças em tempo real
    const nameInput = form.querySelector('[name="serviceName"]');
    const durationInput = form.querySelector('[name="serviceDuration"]');
    const priceInput = form.querySelector('[name="servicePrice"]');
    const descriptionInput = form.querySelector('[name="serviceDescription"]');

    if (nameInput) {
      nameInput.addEventListener("input", () =>
        this.updatePreviewInRealTime("name", nameInput.value),
      );
    }
    if (durationInput) {
      durationInput.addEventListener("input", () =>
        this.updatePreviewInRealTime("duration", durationInput.value),
      );
    }
    if (priceInput) {
      priceInput.addEventListener("input", () =>
        this.updatePreviewInRealTime("price", priceInput.value),
      );
    }
    if (descriptionInput) {
      descriptionInput.addEventListener("input", () =>
        this.updatePreviewInRealTime("description", descriptionInput.value),
      );
    }

    // Adicionar botão de salvar com preview
    this.addSaveWithPreviewButton(originalService);
  }

  // Remove preview em tempo real
  removeRealTimePreview() {
    const previewArea = document.getElementById("servicePreviewArea");
    if (previewArea) {
      previewArea.remove();
    }

    const saveWithPreviewBtn = document.getElementById("saveWithPreviewBtn");
    if (saveWithPreviewBtn) {
      saveWithPreviewBtn.remove();
    }
  }

  // Cria área de preview
  createPreviewArea(originalService) {
    const modal = document.getElementById("serviceModal");
    if (!modal) return;

    // Remover preview existente se houver
    const existingPreview = document.getElementById("servicePreviewArea");
    if (existingPreview) {
      existingPreview.remove();
    }

    const previewArea = document.createElement("div");
    previewArea.id = "servicePreviewArea";
    previewArea.className = "service-preview-area";
    previewArea.innerHTML = `
      <div class="preview-header">
        <h4>👁️ Preview em Tempo Real</h4>
        <p>Veja como o serviço aparecerá no site</p>
      </div>
      <div class="preview-content">
        <div class="service-card preview-card">
          <div class="service-image">
            <i class="${this.getServiceIcon(originalService.name)}"></i>
          </div>
          <div class="service-card-content">
            <h4 id="previewName">${originalService.name}</h4>
            <div class="price" id="previewPrice">R$ ${originalService.price.toFixed(
              2,
            )}</div>
            <div class="duration" id="previewDuration">${
              originalService.duration
            } minutos</div>
            <p id="previewDescription">${
              originalService.description || "Sem descrição"
            }</p>
            <button class="book-btn" disabled>
              <i class="fas fa-calendar-plus"></i> Agendar
            </button>
          </div>
        </div>
      </div>
    `;

    // Inserir após o formulário
    const form = modal.querySelector("form");
    if (form) {
      form.parentNode.insertBefore(previewArea, form.nextSibling);
    }
  }

  // Atualiza preview em tempo real
  updatePreviewInRealTime(field, value) {
    console.log(`🔄 Atualizando preview: ${field} = ${value}`);

    switch (field) {
      case "name":
        const namePreview = document.getElementById("previewName");
        if (namePreview) {
          namePreview.textContent = value || "Nome do serviço";
        }
        break;
      case "price":
        const pricePreview = document.getElementById("previewPrice");
        if (pricePreview) {
          const price = parseFloat(value) || 0;
          pricePreview.textContent = `R$ ${price.toFixed(2)}`;
        }
        break;
      case "duration":
        const durationPreview = document.getElementById("previewDuration");
        if (durationPreview) {
          const duration = parseInt(value) || 0;
          durationPreview.textContent = `${duration} minutos`;
        }
        break;
      case "description":
        const descriptionPreview =
          document.getElementById("previewDescription");
        if (descriptionPreview) {
          descriptionPreview.textContent = value || "Sem descrição";
        }
        break;
    }
  }

  // Adiciona botão de salvar com preview
  addSaveWithPreviewButton(originalService) {
    const modal = document.getElementById("serviceModal");
    if (!modal) return;

    // Remover botão existente se houver
    const existingBtn = document.getElementById("saveWithPreviewBtn");
    if (existingBtn) {
      existingBtn.remove();
    }

    const saveBtn = document.createElement("button");
    saveBtn.id = "saveWithPreviewBtn";
    saveBtn.type = "button";
    saveBtn.className = "btn-primary save-with-preview";
    saveBtn.innerHTML = "💾 Salvar e Atualizar Sistema";
    saveBtn.onclick = () => this.saveAndUpdateSystem(originalService);

    // Inserir após o botão de salvar original
    const originalSaveBtn = modal.querySelector('form button[type="submit"]');
    if (originalSaveBtn) {
      originalSaveBtn.parentNode.insertBefore(
        saveBtn,
        originalSaveBtn.nextSibling,
      );
    }
  }

  // Salva e atualiza o sistema em tempo real
  async saveAndUpdateSystem(originalService) {
    try {
      console.log("🚀 Salvando e atualizando sistema em tempo real...");

      const form = document.getElementById("serviceForm");
      const formData = new FormData(form);

      const updatedService = {
        id: parseInt(formData.get("serviceId")),
        name: formData.get("serviceName"),
        duration: parseInt(formData.get("serviceDuration")),
        price: parseFloat(formData.get("servicePrice")),
        description: formData.get("serviceDescription"),
      };

      console.log("📋 Serviço atualizado:", updatedService);

      // Validar dados
      if (
        !updatedService.name ||
        !updatedService.duration ||
        !updatedService.price
      ) {
        this.showNotification(
          "Por favor, preencha todos os campos obrigatórios.",
          "warning",
          "Campos Vazios! 📝",
        );
        return;
      }

      // Salvar serviço
      const success = await this.saveService(updatedService);

      if (success) {
        console.log("✅ Serviço salvado com sucesso!");

        // Atualizar sistema em tempo real
        await this.updateSystemInRealTime(updatedService);

        // Mostrar confirmação
        this.showUpdateConfirmation(updatedService);

        // Fechar modal após um delay
        setTimeout(() => {
          this.closeServiceModal();
        }, 2000);
      } else {
        alert("Erro ao salvar serviço. Tente novamente.");
      }
    } catch (error) {
      console.error("❌ Erro ao salvar e atualizar sistema:", error);
      alert("Erro ao processar atualização. Tente novamente.");
    }
  }

  // Atualiza o sistema em tempo real
  async updateSystemInRealTime(updatedService) {
    console.log("🔄 Atualizando sistema em tempo real...");

    try {
      // Atualizar serviços na memória
      this.services = this.services.map((service) =>
        service.id === updatedService.id ? updatedService : service,
      );

      // Atualizar localStorage
      localStorage.setItem("clinica_services", JSON.stringify(this.services));

      // Atualizar interfaces em tempo real
      await this.updateAllInterfacesInRealTime(updatedService);

      console.log("✅ Sistema atualizado em tempo real!");
    } catch (error) {
      console.error("❌ Erro ao atualizar sistema:", error);
    }
  }

  // Atualiza todas as interfaces em tempo real
  async updateAllInterfacesInRealTime(updatedService) {
    console.log("🎨 Atualizando interfaces em tempo real...");

    // Atualizar grade de serviços na página inicial
    this.updateServicesGridInRealTime(updatedService);

    // Atualizar lista de serviços no painel admin
    this.updateServicesListInRealTime(updatedService);

    // Atualizar filtros
    await this.populateServiceFilter();

    // Atualizar estatísticas
    await this.updateStatistics();

    // Atualizar agendamentos que usam este serviço
    await this.updateAppointmentsWithService(updatedService);

    // Atualizar finanças se estiver na aba de finanças
    const financesTab = document.getElementById("financesTab");
    if (financesTab && financesTab.classList.contains("active")) {
      console.log("💰 Atualizando finanças em tempo real...");
      await this.loadFinancialData("today");
    }
  }

  // Atualiza grade de serviços em tempo real
  updateServicesGridInRealTime(updatedService) {
    const servicesGrid = document.getElementById("servicesGrid");
    if (!servicesGrid) return;

    const serviceCard = servicesGrid.querySelector(
      `[data-service-id="${updatedService.id}"]`,
    );
    if (serviceCard) {
      // Atualizar card existente
      serviceCard.querySelector("h4").textContent = updatedService.name;
      serviceCard.querySelector(
        ".price",
      ).textContent = `R$ ${updatedService.price.toFixed(2)}`;
      serviceCard.querySelector(
        ".duration",
      ).textContent = `${updatedService.duration} minutos`;
      serviceCard.querySelector("p").textContent =
        updatedService.description || "Sem descrição";

      console.log("✅ Card de serviço atualizado em tempo real!");
    }
  }

  // Atualiza lista de serviços no painel admin em tempo real
  updateServicesListInRealTime(updatedService) {
    const servicesList = document.getElementById("servicesList");
    if (!servicesList) return;

    const serviceItem = servicesList.querySelector(
      `[data-service-id="${updatedService.id}"]`,
    );
    if (serviceItem) {
      // Atualizar item existente
      serviceItem.querySelector("h4").textContent = updatedService.name;
      serviceItem.querySelector(
        "p:nth-of-type(1)",
      ).innerHTML = `<strong>Duração:</strong> ${updatedService.duration} minutos`;
      serviceItem.querySelector(
        "p:nth-of-type(2)",
      ).innerHTML = `<strong>Preço:</strong> R$ ${updatedService.price.toFixed(
        2,
      )}`;
      serviceItem.querySelector("p:nth-of-type(3)").textContent =
        updatedService.description || "Sem descrição";

      console.log("✅ Item de serviço atualizado em tempo real!");
    }
  }

  // Atualiza agendamentos que usam este serviço
  async updateAppointmentsWithService(updatedService) {
    try {
      const appointments = await this.getAppointments();
      const updatedAppointments = appointments.map((apt) => {
        if (apt.serviceId === updatedService.id) {
          return {
            ...apt,
            serviceName: updatedService.name,
            duration: updatedService.duration,
          };
        }
        return apt;
      });

      // Atualizar agendamentos na memória
      this.appointments = updatedAppointments;

      // Atualizar localStorage
      localStorage.setItem(
        "clinica_appointments",
        JSON.stringify(updatedAppointments),
      );

      console.log("✅ Agendamentos atualizados com serviço!");
    } catch (error) {
      console.error("❌ Erro ao atualizar agendamentos:", error);
    }
  }

  // Mostra confirmação de atualização
  showUpdateConfirmation(updatedService) {
    const modal = document.getElementById("serviceModal");
    if (!modal) return;

    const confirmationDiv = document.createElement("div");
    confirmationDiv.className = "update-confirmation";
    confirmationDiv.innerHTML = `
      <div class="confirmation-content">
        <div class="success-icon">✅</div>
        <h4>Serviço Atualizado com Sucesso!</h4>
        <p><strong>${updatedService.name}</strong> foi atualizado em todo o sistema.</p>
        <p>As mudanças já estão visíveis no site!</p>
      </div>
    `;

    // Inserir no modal
    const previewArea = modal.querySelector("#servicePreviewArea");
    if (previewArea) {
      previewArea.appendChild(confirmationDiv);
    }
  }

  // Manipula envio de serviço
  async handleServiceSubmit(e) {
    e.preventDefault();
    console.log("📝 Processando envio de serviço via formulário padrão...");

    const formData = new FormData(e.target);
    const service = {
      id: formData.get("serviceId")
        ? parseInt(formData.get("serviceId"))
        : Date.now(),
      name: formData.get("serviceName"),
      duration: parseInt(formData.get("serviceDuration")),
      price: parseFloat(formData.get("servicePrice")),
      description: formData.get("serviceDescription"),
    };

    console.log("📋 Dados do serviço:", service);

    // Validação básica
    if (!service.name || !service.duration || !service.price) {
      alert("Por favor, preencha todos os campos obrigatórios.");
      return;
    }

    try {
      console.log("💾 Salvando serviço...");
      const success = await this.saveService(service);

      if (success) {
        console.log("✅ Serviço salvo com sucesso!");
        this.closeServiceModal();

        // Recarregar interfaces
        console.log("🔄 Recarregando interfaces...");
        // await this.loadServicesTab(); // REMOVIDO TEMPORARIAMENTE
        await this.loadServices();
        await this.populateServiceFilter();
        await this.updateStatistics();

        this.showNotification(
          "Serviço salvo com sucesso!",
          "success",
          "Perfeito! ✨",
        );
      } else {
        console.error("❌ Falha ao salvar serviço");
        alert("Erro ao salvar serviço. Tente novamente.");
      }
    } catch (error) {
      console.error("❌ Erro ao processar serviço:", error);
      alert("Erro ao processar serviço. Tente novamente.");
    }
  }

  // Exibe agendamentos para admin
  displayAdminAppointments(appointments) {
    try {
      console.log(
        "🖥️ [displayAdminAppointments] Exibindo agendamentos para admin...",
      );
      console.log(
        "📋 [displayAdminAppointments] Dados recebidos:",
        appointments,
      );
      console.log(
        "📋 [displayAdminAppointments] Tipo:",
        Array.isArray(appointments) ? "Array" : typeof appointments,
      );
      console.log(
        "📋 [displayAdminAppointments] Quantidade:",
        appointments?.length || 0,
      );

      const container = document.getElementById("appointmentsList");

      if (!container) {
        console.error(
          "❌ [displayAdminAppointments] Container appointmentsList não encontrado!",
        );
        console.error(
          "❌ [displayAdminAppointments] Tentando novamente em 500ms...",
        );
        setTimeout(() => {
          const retryContainer = document.getElementById("appointmentsList");
          if (retryContainer) {
            console.log(
              "✅ [displayAdminAppointments] Container encontrado na segunda tentativa!",
            );
            this.displayAdminAppointments(appointments);
          } else {
            console.error(
              "❌ [displayAdminAppointments] Container ainda não encontrado após retry!",
            );
          }
        }, 500);
        return;
      }

      console.log(
        "📦 [displayAdminAppointments] Container encontrado:",
        container,
      );

      // SEMPRE renderizar os filtros, independente de ter agendamentos ou não
      // Usar função global de normalização

      // Contar agendamentos por status (sempre calcular, mesmo que seja 0)
      const statusCounts = {
        confirmed: 0,
        completed: 0,
        cancelled: 0,
        today: 0,
      };

      if (appointments && appointments.length > 0) {
        appointments.forEach((apt) => {
          // Normalizar status antes de contar
          const normalizedStatus = this.normalizeStatus(apt.status);
          statusCounts[normalizedStatus] =
            (statusCounts[normalizedStatus] || 0) + 1;
          const today = new Date().toISOString().split("T")[0];
          const aptDate =
            typeof apt.date === "string" ? apt.date.split("T")[0] : apt.date;
          if (aptDate === today) statusCounts.today++;
        });
      }

      console.log(
        "📊 [displayAdminAppointments] Contadores de status:",
        statusCounts,
      );

      // Criar header com contadores (clicáveis) - SEMPRE visível
      const headerHTML = `
        <div class="appointments-header">
          <div class="status-summary">
            <span class="status-badge confirmed clickable" data-status="confirmed" title="Clique para filtrar apenas confirmados">
              Confirmados: ${statusCounts.confirmed}
            </span>
            <span class="status-badge completed clickable" data-status="completed" title="Clique para filtrar apenas concluídos">
              Concluídos: ${statusCounts.completed}
            </span>
            <span class="status-badge cancelled clickable" data-status="cancelled" title="Clique para filtrar apenas cancelados">
              Cancelados: ${statusCounts.cancelled}
            </span>
            <span class="status-badge today clickable" data-status="today" title="Clique para filtrar apenas hoje">
              Hoje: ${statusCounts.today}
            </span>
            <button class="clear-filters-btn" onclick="clinica.clearAllFilters()" title="Limpar todos os filtros">
              🧹 Limpar Filtros
            </button>
          </div>
        </div>
      `;

      // Se não há agendamentos, mostrar apenas os filtros + mensagem
      if (!appointments || appointments.length === 0) {
        console.log(
          "📭 [displayAdminAppointments] Nenhum agendamento encontrado - exibindo mensagem",
        );
        console.log(
          "📭 [displayAdminAppointments] Container antes de limpar:",
          container.innerHTML.substring(0, 100),
        );

        container.innerHTML =
          headerHTML +
          '<div class="no-appointments-message"><p class="text-center" style="padding: 40px; color: #666; font-size: 16px;">📅 Nenhum agendamento encontrado.</p><p class="text-center" style="color: #999; font-size: 14px;">Os agendamentos aparecerão aqui quando forem criados.</p></div>';

        console.log(
          "✅ [displayAdminAppointments] Mensagem de 'nenhum agendamento' exibida",
        );
        console.log(
          "📭 [displayAdminAppointments] Container após limpar:",
          container.innerHTML.substring(0, 200),
        );

        // Adicionar event listeners para os badges clicáveis mesmo sem agendamentos
        this.setupStatusBadgeListeners();
        return;
      }

      const appointmentsHTML = appointments
        .map((apt) => {
          const normalizedStatus = this.normalizeStatus(apt.status);
          const isCancelled = normalizedStatus === "cancelled";

          return `
              <div class="appointment-item ${isCancelled ? "cancelled" : ""}">
                  <div class="appointment-info">
                      <h4>${apt.name || "Sem nome"}</h4>
                      <p><strong>Serviço:</strong> ${
                        apt.service_name ||
                        apt.serviceName ||
                        "Serviço não encontrado"
                      }</p>
                      <p><strong>📅 Data do Serviço:</strong> <span class="service-date">${this.formatServiceDate(
                        apt.date,
                      )}</span></p>
                      <p><strong>🕐 Horário:</strong> ${apt.time || "N/A"}</p>
                      <p><strong>📱 Telefone:</strong> ${apt.phone || "N/A"}</p>
                      <p><strong>Status:</strong> <span class="appointment-status status-${normalizedStatus}">${this.getStatusText(
            normalizedStatus,
          )}</span></p>
                      ${
                        apt.created_at || apt.createdAt
                          ? `<p><strong>📝 Agendado em:</strong> <small>${this.formatCreationDate(
                              apt.created_at || apt.createdAt,
                            )}</small></p>`
                          : ""
                      }
                      ${
                        apt.notes
                          ? `<p><strong>Observações:</strong> ${apt.notes}</p>`
                          : ""
                      }
                  </div>
                  <div class="appointment-actions">
                      <button onclick="clinica.openWhatsAppConfirmation('${
                        apt.phone || ""
                      }', '${apt.name || ""}', '${
            apt.service_name || apt.serviceName || "Serviço não encontrado"
          }', '${apt.date || ""}', '${
            apt.time || ""
          }')" class="btn-whatsapp" title="Enviar confirmação via WhatsApp">
                          📱 WhatsApp
                      </button>
                      <select onchange="clinica.changeAppointmentStatus(${
                        apt.id
                      }, this.value)">
                          <option value="confirmed" ${
                            normalizedStatus === "confirmed" ? "selected" : ""
                          }>Confirmado</option>
                          <option value="completed" ${
                            normalizedStatus === "completed" ? "selected" : ""
                          }>Concluído</option>
                          <option value="cancelled" ${
                            normalizedStatus === "cancelled" ? "selected" : ""
                          }>Cancelado</option>
                      </select>
                      <button onclick="clinica.deleteAppointment(${
                        apt.id
                      })" class="btn-cancel">Excluir</button>
                  </div>
              </div>
          `;
        })
        .join("");

      container.innerHTML = headerHTML + appointmentsHTML;

      // Adicionar event listeners para os badges clicáveis
      this.setupStatusBadgeListeners();

      console.log(
        "✅ [displayAdminAppointments] Agendamentos exibidos com sucesso!",
      );
      console.log(
        "✅ [displayAdminAppointments] Total renderizado:",
        appointments.length,
      );

      // Verificar se os elementos foram realmente inseridos no DOM
      const renderedItems = container.querySelectorAll(".appointment-item");
      console.log(
        "✅ [displayAdminAppointments] Elementos no DOM:",
        renderedItems.length,
      );

      if (renderedItems.length === 0 && appointments.length > 0) {
        console.error(
          "❌ [displayAdminAppointments] ERRO: Agendamentos não foram renderizados no DOM!",
        );
        console.error(
          "❌ [displayAdminAppointments] Container HTML:",
          container.innerHTML.substring(0, 500),
        );
      }
    } catch (error) {
      console.error("❌ Erro ao exibir agendamentos admin:", error);
    }
  }

  // Limpar todos os filtros
  clearAllFilters() {
    // Limpar campos de filtro
    document.getElementById("filterStatus").value = "";
    document.getElementById("filterDate").value = "";
    document.getElementById("filterService").value = "";
    document.getElementById("searchAppointment").value = "";

    // Aplicar filtros limpos
    this.filterAppointments();

    // Remover destaque dos badges
    document.querySelectorAll(".status-badge.clickable").forEach((badge) => {
      badge.classList.remove("active");
    });

    console.log("🧹 Todos os filtros foram limpos!");
  }

  // Aplicar filtro por status ao clicar no badge
  applyStatusFilter(status) {
    // Definir o filtro de status
    document.getElementById("filterStatus").value = status;

    // Aplicar filtros
    this.filterAppointments();

    // Destacar o badge ativo
    document.querySelectorAll(".status-badge.clickable").forEach((badge) => {
      badge.classList.remove("active");
    });

    const activeBadge = document.querySelector(`[data-status="${status}"]`);
    if (activeBadge) {
      activeBadge.classList.add("active");
    }

    console.log(`✅ Filtro aplicado: ${status}`);
  }

  // Configurar event listeners para os badges de status
  setupStatusBadgeListeners() {
    document.querySelectorAll(".status-badge.clickable").forEach((badge) => {
      badge.addEventListener("click", () => {
        const status = badge.getAttribute("data-status");
        this.applyStatusFilter(status);
      });
    });
  }

  // Sistema de Login do Cliente

  // Inicializa portfólio minimalista
  initPortfolio() {
    try {
      console.log("🎨 Inicializando portfólio...");

      // Aguardar o DOM estar pronto
      setTimeout(() => {
        this.setupCarousel();
      }, 500);

      console.log("✅ Portfólio inicializado com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao inicializar portfólio:", error);
    }
  }

  // Configura o carrossel
  setupCarousel() {
    try {
      console.log("🎠 Tentando configurar carrossel...");

      // Obter elementos do carrossel
      this.carouselTrack = document.querySelector(".carousel-track");
      this.indicators = document.querySelectorAll(
        ".carousel-indicators .indicator",
      );

      console.log("🔍 Elementos encontrados:", {
        track: !!this.carouselTrack,
        indicators: this.indicators.length,
      });

      if (!this.carouselTrack || this.indicators.length === 0) {
        console.warn(
          "⚠️ Elementos do carrossel não encontrados, tentando novamente...",
        );
        setTimeout(() => this.setupCarousel(), 1000);
        return;
      }

      // Verificar se há cards no carrossel
      const cards = this.carouselTrack.querySelectorAll(".portfolio-card");
      console.log(`📦 Cards encontrados: ${cards.length}`);

      // Configurar carrossel
      this.currentSlide = 0;
      this.totalSlides = Math.max(this.indicators.length, cards.length);
      this.isAutoPlaying = true;

      console.log(`🎯 Carrossel configurado: ${this.totalSlides} slides`);

      // Inicializar indicadores
      this.updateIndicators();

      // Auto-play do carrossel
      this.startCarouselAutoPlay();

      // Adicionar event listeners para navegação
      this.setupCarouselEvents();

      // Verificar saúde do carrossel periodicamente
      // Limpar intervalo anterior se existir
      if (this.carouselHealthInterval) {
        clearInterval(this.carouselHealthInterval);
      }
      this.carouselHealthInterval = setInterval(() => {
        this.checkCarouselHealth();
      }, 10000); // Verificar a cada 10 segundos

      console.log("✅ Carrossel configurado com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao configurar carrossel:", error);
    }
  }

  // Configura eventos do carrossel
  setupCarouselEvents() {
    try {
      // Event listeners para as setas de navegação
      const prevBtn = document.querySelector(".carousel-prev");
      const nextBtn = document.querySelector(".carousel-next");

      if (prevBtn) {
        prevBtn.addEventListener("click", () => this.prevSlide());
      }

      if (nextBtn) {
        nextBtn.addEventListener("click", () => this.nextSlide());
      }

      // Event listeners para os indicadores (clique e teclado)
      this.indicators.forEach((indicator, index) => {
        indicator.addEventListener("click", () => this.goToSlide(index));
        // Suporte a teclado (Enter e Espaço)
        indicator.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            this.goToSlide(index);
          }
        });
      });

      console.log("✅ Eventos do carrossel configurados!");
    } catch (error) {
      console.error("❌ Erro ao configurar eventos do carrossel:", error);
    }
  }

  // Inicializa efeito de digitação na seção de apresentação
  initTypingEffect() {
    try {
      console.log("⌨️ Inicializando efeito de digitação...");

      const typingElement = document.querySelector(".typing-text");
      if (!typingElement) return;

      const text = typingElement.textContent;
      const highlightSpan = typingElement.querySelector(".highlight");

      if (!highlightSpan) return;

      const originalText = highlightSpan.textContent;
      console.log("📝 Texto original:", originalText);

      // Garantir que o texto completo seja exibido inicialmente
      highlightSpan.textContent = originalText;

      // Aguardar um pouco antes de iniciar o efeito
      setTimeout(() => {
        highlightSpan.textContent = "";
        startTypingEffect();
      }, 2000);

      let currentIndex = 0;
      let cycleCount = 0; // Contador de ciclos
      const maxCycles = 2; // Máximo de 2 ciclos
      const typingSpeed = 150; // Velocidade da digitação em ms

      const startTypingEffect = () => {
        const typeText = () => {
          if (currentIndex < originalText.length) {
            highlightSpan.textContent += originalText[currentIndex];
            currentIndex++;
            setTimeout(typeText, typingSpeed);
          } else {
            // Pausa antes de começar a apagar
            setTimeout(eraseText, 3000); // Pausa mais longa para mostrar o nome completo
          }
        };

        const eraseText = () => {
          if (currentIndex > 0) {
            highlightSpan.textContent = originalText.substring(
              0,
              currentIndex - 1,
            );
            currentIndex--;
            setTimeout(eraseText, typingSpeed / 2);
          } else {
            // Incrementar contador de ciclos
            cycleCount++;

            if (cycleCount < maxCycles) {
              // Pausa antes de começar a digitar novamente
              setTimeout(typeText, 1000);
            } else {
              // Após 2 ciclos, manter o texto completo
              highlightSpan.textContent = originalText;
              console.log("✅ Efeito de digitação finalizado após 2 ciclos");
            }
          }
        };

        // Iniciar o efeito
        typeText();
      };

      console.log("✅ Efeito de digitação inicializado!");
    } catch (error) {
      console.error("❌ Erro ao inicializar efeito de digitação:", error);
    }
  }

  // Navegar para o slide anterior
  prevSlide() {
    this.currentSlide =
      (this.currentSlide - 1 + this.totalSlides) % this.totalSlides;
    this.updateCarousel();
    this.pauseAndResumeAutoPlay();
  }

  // Navegar para o próximo slide
  nextSlide() {
    this.currentSlide = (this.currentSlide + 1) % this.totalSlides;
    this.updateCarousel();
    this.pauseAndResumeAutoPlay();
  }

  // Ir para um slide específico
  goToSlide(slideIndex) {
    this.currentSlide = slideIndex;
    this.updateCarousel();
    this.pauseAndResumeAutoPlay();
  }

  // Pausar auto-play temporariamente e retomar
  pauseAndResumeAutoPlay() {
    try {
      // Pausar auto-play
      if (this.carouselAutoPlayInterval) {
        clearInterval(this.carouselAutoPlayInterval);
      }

      // Retomar auto-play após 3 segundos (reduzido para melhor experiência)
      setTimeout(() => {
        if (this.isAutoPlaying) {
          this.startCarouselAutoPlay();
        }
      }, 3000);

      console.log("⏸️ Auto-play pausado temporariamente");
    } catch (error) {
      console.error("❌ Erro ao pausar/retomar auto-play:", error);
    }
  }

  // Pausar auto-play (para interação do usuário)
  pauseAutoPlay() {
    this.isAutoPlaying = false;
    if (this.carouselAutoPlayInterval) {
      clearInterval(this.carouselAutoPlayInterval);
    }
    console.log("⏸️ Auto-play pausado pelo usuário");
  }

  // Retomar auto-play
  resumeAutoPlay() {
    this.isAutoPlaying = true;
    this.startCarouselAutoPlay();
    console.log("▶️ Auto-play retomado");
  }

  // Atualizar o carrossel
  updateCarousel() {
    try {
      if (!this.carouselTrack) {
        console.warn("⚠️ Carousel track não encontrado");
        return;
      }

      // Calcular largura do slide baseada no tamanho real dos cards
      const cards = this.carouselTrack.querySelectorAll(".portfolio-card");
      if (cards.length === 0) {
        console.warn("⚠️ Cards do carrossel não encontrados");
        return;
      }

      // Obter largura real do card + gap
      const cardRect = cards[0].getBoundingClientRect();
      const slideWidth = cardRect.width + 32; // largura real do card + gap
      const translateX = -this.currentSlide * slideWidth;

      // Aplicar transformação com transição suave
      this.carouselTrack.style.transition = "transform 0.5s ease-in-out";
      this.carouselTrack.style.transform = `translateX(${translateX}px)`;

      // Atualizar indicadores
      this.updateIndicators();

      console.log(
        `✅ Carrossel movido para slide ${this.currentSlide} (translateX: ${translateX}px)`,
      );
    } catch (error) {
      console.error("❌ Erro ao atualizar carrossel:", error);
    }
  }

  // Iniciar auto-play
  startAutoPlay() {
    setInterval(() => {
      this.nextSlide();
    }, 5000); // Mudar slide a cada 5 segundos
  }

  // Iniciar auto-play do carrossel
  startCarouselAutoPlay() {
    try {
      if (this.carouselAutoPlayInterval) {
        clearInterval(this.carouselAutoPlayInterval);
      }

      // Garantir que o auto-play funcione em loop contínuo
      this.carouselAutoPlayInterval = setInterval(() => {
        if (this.isAutoPlaying && this.totalSlides > 1) {
          console.log("🎠 Movendo para próximo slide...");
          this.nextSlide();
        }
      }, 4000); // Mudar slide a cada 4 segundos

      console.log("✅ Auto-play do carrossel iniciado!");
    } catch (error) {
      console.error("❌ Erro ao iniciar auto-play:", error);
    }
  }

  // Verificar e reiniciar carrossel se necessário
  checkCarouselHealth() {
    try {
      if (!this.carouselAutoPlayInterval || !this.isAutoPlaying) {
        console.log("🔧 Verificando saúde do carrossel...");
        this.isAutoPlaying = true;
        this.startCarouselAutoPlay();
      }
    } catch (error) {
      console.error("❌ Erro ao verificar saúde do carrossel:", error);
    }
  }

  // Atualizar indicadores do carrossel
  updateIndicators() {
    try {
      if (!this.indicators) return;

      this.indicators.forEach((indicator, index) => {
        indicator.classList.toggle("active", index === this.currentSlide);
      });

      console.log(`✅ Indicadores atualizados para slide ${this.currentSlide}`);
    } catch (error) {
      console.error("❌ Erro ao atualizar indicadores:", error);
    }
  }

  // Abrir WhatsApp para confirmação de agendamento
  openWhatsAppConfirmation(phone, name, serviceName, date, time) {
    try {
      console.log(`📱 Abrindo WhatsApp para confirmação: ${name} (${phone})`);

      // Formatar a data para exibição (versão limpa para WhatsApp, sem HTML)
      const formattedDate = this.formatServiceDateForWhatsApp(date);

      // Detectar horário para saudação
      const currentHour = new Date().getHours();
      let greeting = "Olá";

      if (currentHour >= 5 && currentHour < 12) {
        greeting = "Bom dia";
      } else if (currentHour >= 12 && currentHour < 18) {
        greeting = "Boa tarde";
      } else {
        greeting = "Boa noite";
      }

      // Criar mensagem personalizada e simplificada
      const message = `${greeting} ${name}!

Confirmando seu agendamento:
Data: ${formattedDate}
Horário: ${time}
Serviço: ${serviceName}

Você confirma que irá comparecer?`;

      // Codificar a mensagem para URL
      const encodedMessage = encodeURIComponent(message);

      // Criar link do WhatsApp
      const whatsappUrl = `https://wa.me/${phone.replace(
        /\D/g,
        "",
      )}?text=${encodedMessage}`;

      // Abrir WhatsApp em nova aba
      window.open(whatsappUrl, "_blank");

      console.log("✅ WhatsApp aberto com sucesso!");
    } catch (error) {
      console.error("❌ Erro ao abrir WhatsApp:", error);
      alert("Erro ao abrir WhatsApp. Verifique se o número está correto.");
    }
  }

  // Formatar data do serviço (quando será realizado)
  formatServiceDate(dateString) {
    if (!dateString) {
      return `<span class="date-future">-</span>`;
    }

    // Aceitar 'YYYY-MM-DD' e ISO 'YYYY-MM-DDTHH:mm:ssZ'
    const dateOnly =
      typeof dateString === "string" ? dateString.split("T")[0] : dateString;

    const parts = String(dateOnly).split("-");
    let date;
    if (parts.length === 3 && !parts.some((p) => isNaN(Number(p)))) {
      date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    } else {
      const tmp = new Date(dateString);
      if (isNaN(tmp.getTime())) {
        return `<span class="date-future">${String(dateOnly)}</span>`;
      }
      date = tmp;
    }

    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Comparar por Y-M-D para evitar problemas de fuso
    const toYMD = (d) =>
      new Date(d.getFullYear(), d.getMonth(), d.getDate())
        .toISOString()
        .split("T")[0];
    const dYMD = toYMD(date);
    const todayYMD = toYMD(today);
    const tomorrowYMD = toYMD(tomorrow);

    if (dYMD === todayYMD) {
      return `<span class="date-today">${date.toLocaleDateString(
        "pt-BR",
      )} (Hoje)</span>`;
    } else if (dYMD === tomorrowYMD) {
      return `<span class="date-tomorrow">${date.toLocaleDateString(
        "pt-BR",
      )} (Amanhã)</span>`;
    }
    return `<span class="date-future">${date.toLocaleDateString(
      "pt-BR",
    )}</span>`;
  }

  // Formatar data do serviço para WhatsApp (versão limpa, sem HTML)
  formatServiceDateForWhatsApp(dateString) {
    if (!dateString) return "-";
    const dateOnly =
      typeof dateString === "string" ? dateString.split("T")[0] : dateString;
    const [year, month, day] = String(dateOnly).split("-").map(Number);
    const date = new Date(year, month - 1, day);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    console.log(`🔍 Formatando data do serviço para WhatsApp:`, {
      dateString,
      parsedDate: date.toISOString(),
      today: today.toISOString(),
      tomorrow: tomorrow.toISOString(),
    });

    // Verificar se é hoje, amanhã ou outro dia (retornando apenas texto)
    if (date.toDateString() === today.toDateString()) {
      return `${date.toLocaleDateString("pt-BR")} (Hoje)`;
    } else if (date.toDateString() === tomorrow.toDateString()) {
      return `${date.toLocaleDateString("pt-BR")} (Amanhã)`;
    } else {
      return date.toLocaleDateString("pt-BR");
    }
  }

  // Formatar data de criação do agendamento
  formatCreationDate(createdAtString) {
    // Garantir que a data seja interpretada corretamente
    const date = new Date(createdAtString); // Remover o Z que estava causando problema
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    console.log(`🔍 Formatando data de criação:`, {
      createdAtString,
      parsedDate: date.toISOString(),
      now: now.toISOString(),
      diffDays,
    });

    if (diffDays === 1) {
      return `${date.toLocaleDateString("pt-BR")} às ${date.toLocaleTimeString(
        "pt-BR",
        { hour: "2-digit", minute: "2-digit" },
      )} (há 1 dia)`;
    } else if (diffDays > 1) {
      return `${date.toLocaleDateString("pt-BR")} às ${date.toLocaleTimeString(
        "pt-BR",
        { hour: "2-digit", minute: "2-digit" },
      )} (há ${diffDays} dias)`;
    } else {
      return `${date.toLocaleDateString("pt-BR")} às ${date.toLocaleTimeString(
        "pt-BR",
        { hour: "2-digit", minute: "2-digit" },
      )} (hoje)`;
    }
  }

  // Exibe serviços
  displayServices(services) {
    console.log("🖥️ Exibindo serviços:", services);
    const container = document.getElementById("servicesList");

    if (!container) {
      console.error("❌ Container de serviços não encontrado!");
      return;
    }

    if (!services || services.length === 0) {
      container.innerHTML =
        '<p class="text-center">Nenhum serviço cadastrado.</p>';
      return;
    }

    container.innerHTML = services
      .map((service) => {
        console.log(`🎯 Renderizando serviço:`, service);
        return `
            <div class="service-item" data-service-id="${service.id}">
                <div class="service-info">
                    <h4>${service.name || "Nome não definido"}</h4>
                    <p><strong>Duração:</strong> ${
                      service.duration || 0
                    } minutos</p>
                    <p><strong>Preço:</strong> R$ ${(
                      service.price || 0
                    ).toFixed(2)}</p>
                    <p>${service.description || "Sem descrição"}</p>
                </div>
                <div class="service-actions">
                    <button onclick="clinica.openServiceModal(${JSON.stringify(
                      service,
                    ).replace(
                      /"/g,
                      "&quot;",
                    )})" class="btn-secondary">Editar</button>
                    <button onclick="clinica.deleteService(${
                      service.id
                    })" class="btn-cancel">Excluir</button>
                </div>
            </div>
        `;
      })
      .join("");

    console.log(`✅ ${services.length} serviços exibidos com sucesso!`);
  }

  // Exibe clientes com informações detalhadas
  displayClients(clients) {
    try {
      const container = document.getElementById("clientsList");

      if (!container) {
        console.error("❌ Container de clientes não encontrado");
        return;
      }

      if (!clients || clients.length === 0) {
        container.innerHTML =
          '<p class="text-center">Nenhum cliente encontrado.</p>';
        return;
      }

      // Ordenar clientes por número de agendamentos (mais frequentes primeiro)
      // Se não tiver appointmentCount, usar 0 como padrão
      const sortedClients = clients.sort(
        (a, b) => (b.appointment_count || 0) - (a.appointment_count || 0),
      );

      container.innerHTML = sortedClients
        .map((client) => {
          const lastAppointment = client.last_appointment
            ? new Date(client.last_appointment).toLocaleDateString("pt-BR")
            : "Nunca";

          const firstAppointment = client.first_appointment
            ? new Date(client.first_appointment).toLocaleDateString("pt-BR")
            : "N/A";

          const lastService = client.last_service || "N/A";

          // Calcular frequência de agendamento
          let frequency = "N/A";
          if (client.first_appointment && client.appointment_count > 1) {
            const first = new Date(client.first_appointment);
            const last = new Date(client.last_appointment);
            const daysDiff = Math.ceil((last - first) / (1000 * 60 * 60 * 24));
            const avgDays = Math.round(
              daysDiff / (client.appointment_count - 1),
            );
            frequency = `A cada ${avgDays} dias em média`;
          }

          return `
            <div class="client-item">
                <div class="client-info">
                    <h4>${client.name || "Nome não informado"}</h4>
                    <p><strong>📱 Telefone:</strong> ${
                      client.phone || "Telefone não informado"
                    }</p>
                    <p><strong>📊 Total de Agendamentos:</strong> <span class="appointment-count">${
                      client.appointment_count || 0
                    }</span></p>
                    <p><strong>📅 Primeiro Agendamento:</strong> ${firstAppointment}</p>
                    <p><strong>🕐 Último Agendamento:</strong> <span class="last-appointment">${lastAppointment}</span></p>
                    <p><strong>🔧 Último Serviço:</strong> ${lastService}</p>
                    <p><strong>⏱️ Frequência:</strong> ${frequency}</p>
                </div>
                <div class="client-actions">
                    <button onclick="clinica.deleteClient('${
                      client.phone || ""
                    }')" class="btn-cancel">Excluir</button>
                </div>
            </div>
        `;
        })
        .join("");

      console.log("✅ Lista de clientes atualizada:", clients.length);
    } catch (error) {
      console.error("❌ Erro ao exibir clientes:", error);
      if (container) {
        container.innerHTML = `
          <div class="error-message">
            <p>Erro ao carregar clientes. Tente novamente.</p>
          </div>
        `;
      }
    }
  }

  // Exibe agendamentos para cliente
  displayAppointments(appointments) {
    const container = document.getElementById("appointmentsContainer");

    if (appointments.length === 0) {
      container.innerHTML =
        '<p class="text-center">Nenhum agendamento encontrado para este telefone.</p>';
      return;
    }

    container.innerHTML = appointments
      .map(
        (apt) => `
            <div class="appointment-item">
                <div class="appointment-info">
                    <h4>${apt.serviceName}</h4>
                    <p><strong>Data:</strong> ${new Date(
                      apt.date,
                    ).toLocaleDateString()}</p>
                    <p><strong>Horário:</strong> ${apt.time}</p>
                    <p><strong>Status:</strong> <span class="status-${
                      apt.status
                    }">${this.getStatusText(apt.status)}</span></p>
                    ${
                      apt.notes
                        ? `<p><strong>Observações:</strong> ${apt.notes}</p>`
                        : ""
                    }
                </div>
                <div class="appointment-actions">
                    ${
                      apt.status === "confirmed"
                        ? `<button onclick="clinica.cancelAppointment(${apt.id})" class="btn-cancel">Cancelar</button>`
                        : ""
                    }
                </div>
            </div>
        `,
      )
      .join("");
  }

  // Obtém texto do status
  getStatusText(status) {
    if (!status) return "Confirmado";

    // Normalizar status (português -> inglês)
    const statusLower = String(status).toLowerCase();
    const normalizedStatus =
      statusLower === "confirmado"
        ? "confirmed"
        : statusLower === "concluído" || statusLower === "concluido"
        ? "completed"
        : statusLower === "cancelado"
        ? "cancelled"
        : statusLower;

    const statusMap = {
      confirmed: "Confirmado",
      cancelled: "Cancelado",
      completed: "Concluído",
      confirmado: "Confirmado", // Fallback
      concluído: "Concluído", // Fallback
      concluido: "Concluído", // Fallback
      cancelado: "Cancelado", // Fallback
    };

    return statusMap[normalizedStatus] || "Confirmado";
    return statusMap[status] || status;
  }

  // Métodos de dados
  async getServices() {
    try {
      console.log("🔍 Buscando serviços da API...");

      // Usar URL relativa para evitar problemas de CORS
      const response = await fetch("/api/services", {
        method: "GET",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
      });

      if (response.ok) {
        const services = await response.json();
        console.log("✅ Serviços carregados da API:", services.length);

        // Salvar no localStorage
        localStorage.setItem("clinica_services", JSON.stringify(services));
        return services;
      } else {
        console.warn("⚠️ API retornou erro, usando fallback");
        throw new Error(`API error: ${response.status}`);
      }
    } catch (error) {
      console.error("❌ Erro ao buscar serviços:", error);

      // Fallback para localStorage
      const fallbackServices = JSON.parse(
        localStorage.getItem("clinica_services") || "[]",
      );

      if (fallbackServices.length === 0) {
        console.log("🔄 Usando serviços padrão");
        return CONFIG.DEFAULT_SERVICES;
      }

      return fallbackServices;
    }
  }

  getServiceById(id) {
    // Usar serviços da memória se disponível, senão buscar da API
    if (this.services && this.services.length > 0) {
      return this.services.find((service) => service.id === id);
    }
    // Fallback para localStorage
    const localServices = JSON.parse(
      localStorage.getItem("clinica_services") || "[]",
    );
    return localServices.find((service) => service.id === id);
  }

  async saveService(service) {
    try {
      console.log("💾 Salvando serviço:", service);

      // Obter serviços da API
      const services = await this.getServices();
      console.log("📋 Serviços existentes:", services);

      const existingIndex = services.findIndex((s) => s.id === service.id);
      console.log(`🔍 Índice do serviço existente: ${existingIndex}`);

      if (existingIndex >= 0) {
        // Atualizar serviço existente
        console.log("✏️ Atualizando serviço existente");
        services[existingIndex] = service;
      } else {
        // Adicionar novo serviço
        console.log("➕ Adicionando novo serviço");
        services.push(service);
      }

      // Salvar no localStorage como fallback
      localStorage.setItem("clinica_services", JSON.stringify(services));
      console.log("💾 Serviços salvos no localStorage");

      // Atualizar a lista de serviços na memória
      this.services = services;
      console.log("🧠 Serviços atualizados na memória");

      return true;
    } catch (error) {
      console.error("❌ Erro ao salvar serviço:", error);
      return false;
    }
  }

  async deleteService(id) {
    const confirmed = await this.showCustomConfirm(
      "Tem certeza que deseja excluir este serviço?",
      "Excluir Serviço",
      "🗑️",
    );

    if (confirmed) {
      try {
        console.log(`🗑️ Excluindo serviço com ID: ${id}`);

        // Obter serviços da API
        const services = await this.getServices();
        console.log("📋 Serviços antes da exclusão:", services);

        const filteredServices = services.filter((s) => s.id !== id);
        console.log("📋 Serviços após filtro:", filteredServices);

        // Atualizar localStorage como fallback
        localStorage.setItem(
          "clinica_services",
          JSON.stringify(filteredServices),
        );

        // Atualizar serviços na memória
        this.services = filteredServices;

        // Recarregar interfaces
        // await this.loadServicesTab(); // REMOVIDO TEMPORARIAMENTE
        await this.loadServices();
        await this.populateServiceFilter();
        await this.updateStatistics();

        console.log("✅ Serviço excluído com sucesso!");
        this.showNotification(
          "Serviço excluído com sucesso!",
          "success",
          "Removido! 🗑️",
        );
      } catch (error) {
        console.error("❌ Erro ao excluir serviço:", error);
        alert("Erro ao excluir serviço. Tente novamente.");
      }
    }
  }

  async getAppointments(forceRefresh = false) {
    try {
      console.log("🔍 Buscando agendamentos da API...");

      // Adicionar timestamp para evitar cache
      const timestamp = forceRefresh ? `?t=${Date.now()}` : "";

      // Usar URL relativa para evitar problemas de CORS
      const response = await fetch(`/api/appointments${timestamp}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      });

      if (response.ok) {
        const raw = await response.json();
        console.log("✅ Agendamentos carregados da API:", raw.length);

        // Normalizar dados (datas e status) para evitar que ISO com 'T' quebre a UI
        const appointments = (raw || []).map((a) => {
          const dateStr =
            typeof a.date === "string" ? a.date.split("T")[0] : a.date;
          const status = this.normalizeStatus(a.status);
          return { ...a, date: dateStr, status };
        });

        // Salvar no localStorage
        localStorage.setItem(
          "clinica_appointments",
          JSON.stringify(appointments),
        );
        return appointments;
      } else {
        console.warn("⚠️ API retornou erro, usando fallback");
        throw new Error(`API error: ${response.status}`);
      }
    } catch (error) {
      console.error("❌ Erro ao buscar agendamentos:", error);

      // Fallback para localStorage
      const fallbackAppointments = JSON.parse(
        localStorage.getItem("clinica_appointments") || "[]",
      );

      return fallbackAppointments;
    }
  }

  async getAppointmentsByPhone(phone) {
    try {
      const appointments = await this.getAppointments();
      const filteredAppointments = appointments.filter(
        (apt) => apt.phone === phone,
      );
      console.log(
        `📱 Agendamentos para telefone ${phone}:`,
        filteredAppointments,
      );
      return filteredAppointments;
    } catch (error) {
      console.error("❌ Erro ao buscar agendamentos por telefone:", error);
      return [];
    }
  }

  async saveAppointment(appointment) {
    try {
      console.log("💾 Salvando agendamento:", appointment);

      // Usar URL relativa para evitar problemas de CORS
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(appointment),
      });

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch (parseError) {
          errorData = {};
        }

        console.error("❌ Erro da API:", errorData);

        // Sempre abrir WhatsApp para a Izabela com os dados do cliente (não para o número do cliente)
        try {
          const urlIzabela = this.getWhatsAppUrlForOwner(appointment);
          window.open(urlIzabela, "_blank");
          console.log(
            "📱 WhatsApp aberto para Izabela (fallback - API falhou)",
          );
        } catch (urlErr) {
          console.warn(
            "⚠️ Não foi possível abrir WhatsApp para Izabela:",
            urlErr,
          );
        }

        // Conflito de horário: mensagem específica
        if (errorData.conflict) {
          this.showNotification(
            "Este horário já está ocupado. O WhatsApp foi aberto para a Izabela com os dados. Escolha outro horário e tente novamente.",
            "error",
            "Ops! 😅",
          );
          return {
            success: false,
            error: errorData.error,
            alreadyNotified: true,
          };
        }

        // Campos faltando
        if (errorData.missing_fields) {
          this.showNotification(
            `Campos obrigatórios: ${errorData.missing_fields.join(", ")}`,
            "error",
            "Ops! 😅",
          );
          return {
            success: false,
            error: errorData.error,
            alreadyNotified: true,
          };
        }

        // Outros erros (ex.: banco indisponível): avisar mas já abrimos o WhatsApp para Izabela
        this.showNotification(
          "Não foi possível salvar no sistema. O WhatsApp foi aberto para a Izabela com os dados do agendamento — envie a mensagem para ela e tente novamente mais tarde.",
          "warning",
          "Atenção",
        );
        return {
          success: false,
          error: errorData.error || "Erro ao salvar.",
          alreadyNotified: true,
        };
      }

      let responseData;
      try {
        responseData = await response.json();
        console.log("✅ Agendamento salvo com sucesso:", responseData);
      } catch (parseError) {
        console.error("❌ Erro ao parsear resposta de sucesso:", parseError);
        // Mesmo com erro no parse, o agendamento foi salvo (status 201)
        // Criar objeto de resposta básico
        responseData = {
          success: true,
          message: "Agendamento criado com sucesso!",
        };
      }

      // Extrair dados do agendamento (pode estar em responseData.appointment ou responseData diretamente)
      const savedAppointment = responseData.appointment || responseData;

      // Abrir WhatsApp só para a Izabela (empreendedora), com dados do cliente — nunca para o número do cliente
      const urlIzabela =
        responseData.whatsapp_reminder && responseData.whatsapp_reminder.url
          ? responseData.whatsapp_reminder.url
          : this.getWhatsAppUrlForOwner(savedAppointment || appointment);
      setTimeout(() => {
        window.open(urlIzabela, "_blank");
        console.log(
          "✅ WhatsApp aberto para a Izabela com os dados do agendamento.",
        );
      }, 500);

      // Salvar no localStorage como backup
      try {
        const existingAppointments = JSON.parse(
          localStorage.getItem("clinica_appointments") || "[]",
        );
        existingAppointments.push(savedAppointment);
        localStorage.setItem(
          "clinica_appointments",
          JSON.stringify(existingAppointments),
        );
        console.log("💾 Agendamento salvo no localStorage como backup");
      } catch (localError) {
        console.warn("⚠️ Erro ao salvar no localStorage:", localError);
      }

      // Cadastrar/atualizar cliente automaticamente (não crítico - agendamento já foi salvo)
      console.log("👥 Cadastrando cliente automaticamente...");
      try {
        await this.saveClient(
          appointment.name,
          appointment.phone,
          appointment.serviceName,
          appointment.date,
        );
        console.log("✅ Cliente salvo/atualizado com sucesso");
      } catch (clientError) {
        console.warn(
          "⚠️ Erro ao salvar cliente (não crítico - agendamento já foi salvo):",
          clientError,
        );
        // Não lançar erro - o agendamento principal já foi salvo
      }

      // Atualizar estatísticas após salvar (não crítico)
      console.log("📊 Atualizando estatísticas após salvar agendamento...");
      try {
        await this.updateStatistics();
        console.log("✅ Estatísticas atualizadas após salvar agendamento");
      } catch (statsError) {
        console.warn("⚠️ Erro ao atualizar estatísticas:", statsError);
      }

      // Retornar objeto com success para compatibilidade
      return { success: true, appointment: savedAppointment };
    } catch (error) {
      console.error("❌ Erro ao salvar agendamento:", error);
      console.error("❌ Stack trace:", error.stack);

      // Retornar objeto com erro para compatibilidade
      return {
        success: false,
        error: error.message || "Erro ao salvar agendamento. Tente novamente.",
      };
    }
  }

  // Salva ou atualiza cliente automaticamente
  async saveClient(name, phone, serviceName = null, appointmentDate = null) {
    try {
      console.log(`👥 Salvando/atualizando cliente: ${name} (${phone})`);

      const clients = await this.getClients();
      const existingClient = clients.find((c) => c.phone === phone);

      if (existingClient) {
        // Cliente já existe - atualizar informações
        console.log(`✅ Cliente existente encontrado: ${existingClient.name}`);
        existingClient.name = name; // Atualizar nome caso tenha mudado
        existingClient.appointmentCount++;
        existingClient.lastAppointment =
          appointmentDate || new Date().toISOString();
        existingClient.lastService = serviceName || existingClient.lastService;

        console.log(
          `📊 Cliente atualizado: ${existingClient.appointmentCount} agendamentos`,
        );
      } else {
        // Novo cliente - criar entrada
        console.log(`🆕 Criando novo cliente: ${name}`);
        const newClient = {
          name,
          phone,
          appointmentCount: 1,
          firstAppointment: appointmentDate || new Date().toISOString(),
          lastAppointment: appointmentDate || new Date().toISOString(),
          lastService: serviceName,
          createdAt: new Date().toISOString(),
        };

        clients.push(newClient);
        console.log(`✅ Novo cliente criado: ${newClient.name}`);
      }

      // Salvar no localStorage
      localStorage.setItem("clinica_clients", JSON.stringify(clients));
      console.log(
        `💾 Clientes salvos no localStorage: ${clients.length} total`,
      );

      // Atualizar estatísticas se estiver no painel admin
      if (window.location.pathname.includes("admin.html")) {
        try {
          await this.updateStatistics();
          await this.loadClientsTab();
          console.log("✅ Interface administrativa atualizada");
        } catch (updateError) {
          console.warn("⚠️ Erro ao atualizar interface admin:", updateError);
        }
      }

      return true;
    } catch (error) {
      console.error("❌ Erro ao salvar cliente:", error);
      return false;
    }
  }

  async getClients() {
    try {
      console.log("👥 Buscando clientes...");

      // Primeiro tentar buscar da API
      try {
        console.log("🔗 Tentando API: /api/clients");
        const response = await fetch("/api/clients", {
          method: "GET",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        });

        console.log(
          "📡 Resposta da API:",
          response.status,
          response.statusText,
        );

        if (response.ok) {
          const clients = await response.json();
          console.log("✅ Clientes carregados da API:", clients.length);
          return clients;
        } else {
          console.warn(
            "⚠️ API retornou erro:",
            response.status,
            response.statusText,
          );
        }
      } catch (apiError) {
        console.warn("⚠️ Erro na API, usando localStorage:", apiError);
      }

      // Fallback para localStorage
      const storedClients = localStorage.getItem("clinica_clients");
      console.log(
        "🔍 Verificando localStorage:",
        storedClients ? "Dados encontrados" : "Nenhum dado",
      );

      if (storedClients) {
        try {
          const clients = JSON.parse(storedClients);
          console.log(
            "📱 Clientes carregados do localStorage:",
            clients.length,
          );
          return clients;
        } catch (parseError) {
          console.error("❌ Erro ao fazer parse do localStorage:", parseError);
        }
      }

      console.log("📝 Nenhum cliente encontrado, retornando array vazio");
      return [];
    } catch (error) {
      console.error("❌ Erro ao buscar clientes:", error);
      return [];
    }
  }

  // Métodos de ação
  async changeAppointmentStatus(id, status) {
    try {
      console.log(`🔄 Alterando status do agendamento ${id} para: ${status}`);

      // Primeiro, tentar atualizar na API se possível
      try {
        const response = await fetch(`/api/appointments/${id}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: status }),
        });

        if (response.ok) {
          console.log("✅ Status atualizado na API com sucesso");
        } else {
          console.warn(
            "⚠️ Não foi possível atualizar na API, continuando com localStorage",
          );
        }
      } catch (apiError) {
        console.warn(
          "⚠️ Erro ao atualizar na API, continuando com localStorage:",
          apiError,
        );
      }

      // Obter agendamentos atualizados
      let appointments = await this.getAppointments();

      // Se a API não foi atualizada, usar dados do localStorage
      const appointment = appointments.find((apt) => apt.id === id);
      if (!appointment || appointment.status !== status) {
        console.log("🔄 Usando dados do localStorage para atualização");
        appointments = JSON.parse(
          localStorage.getItem("clinica_appointments") || "[]",
        );
      }

      const appointmentToUpdate = appointments.find((apt) => apt.id === id);

      if (appointmentToUpdate) {
        console.log("📋 Agendamento encontrado:", appointmentToUpdate);

        // Atualizar status
        appointmentToUpdate.status = status;

        // Salvar no localStorage
        localStorage.setItem(
          "clinica_appointments",
          JSON.stringify(appointments),
        );

        // Atualizar na memória
        this.appointments = appointments;

        // Forçar atualização da interface com dados locais
        this.displayAdminAppointments(appointments);

        // Atualizar estatísticas
        await this.updateStatistics();

        // Atualizar finanças se estiver na aba de finanças
        const financesTab = document.getElementById("financesTab");
        if (financesTab && financesTab.classList.contains("active")) {
          console.log("💰 Atualizando finanças após mudança de status...");
          await this.loadFinancialData("today");
        }

        // Atualizar interface do cliente se estiver logado
        if (localStorage.getItem("loggedClient")) {
          await this.refreshClientDashboard();
        }

        console.log("✅ Status atualizado com sucesso!");
        this.showNotification(
          "Status atualizado com sucesso!",
          "success",
          "Atualizado! 🔄",
        );
      } else {
        console.warn("⚠️ Agendamento não encontrado");
        alert("Agendamento não encontrado!");
      }
    } catch (error) {
      console.error("❌ Erro ao alterar status:", error);
      alert("Erro ao alterar status: " + error.message);
    }
  }

  async deleteAppointment(id) {
    const confirmed = await this.showCustomConfirm(
      "Tem certeza que deseja excluir este agendamento?",
      "Excluir Agendamento",
      "🗑️",
    );

    if (confirmed) {
      try {
        console.log(`🗑️ Excluindo agendamento com ID: ${id}`);

        // Primeiro, excluir da API se possível
        try {
          const response = await fetch(`/api/appointments/${id}`, {
            method: "DELETE",
          });

          if (response.ok) {
            console.log("✅ Agendamento excluído da API com sucesso");
          } else {
            console.warn(
              "⚠️ Não foi possível excluir da API, continuando com localStorage",
            );
          }
        } catch (apiError) {
          console.warn(
            "⚠️ Erro ao excluir da API, continuando com localStorage:",
            apiError,
          );
        }

        // Obter agendamentos atualizados
        let appointments = await this.getAppointments();

        // Se a API não foi atualizada, usar dados do localStorage
        if (appointments.find((apt) => apt.id === id)) {
          console.log("🔄 Usando dados do localStorage para exclusão");
          appointments = JSON.parse(
            localStorage.getItem("clinica_appointments") || "[]",
          );
        }

        const filteredAppointments = appointments.filter(
          (apt) => apt.id !== id,
        );

        console.log(
          `📋 Agendamentos após exclusão: ${filteredAppointments.length}`,
        );

        // Salvar no localStorage
        localStorage.setItem(
          "clinica_appointments",
          JSON.stringify(filteredAppointments),
        );

        // Atualizar na memória
        this.appointments = filteredAppointments;

        // Forçar atualização da interface com dados locais
        this.displayAdminAppointments(filteredAppointments);

        // Atualizar estatísticas
        await this.updateStatistics();

        // Atualizar interface do cliente se estiver logado
        if (localStorage.getItem("loggedClient")) {
          await this.refreshClientDashboard();
        }

        console.log("✅ Agendamento excluído com sucesso!");
        this.showNotification(
          "Agendamento excluído com sucesso!",
          "success",
          "Removido! 🗑️",
        );
      } catch (error) {
        console.error("❌ Erro ao excluir agendamento:", error);
        alert("Erro ao excluir agendamento: " + error.message);
      }
    }
  }

  async cancelAppointment(id) {
    const confirmed = await this.showCustomConfirm(
      "Tem certeza que deseja cancelar este agendamento?",
      "Cancelar Agendamento",
      "❌",
    );

    if (confirmed) {
      try {
        console.log(`❌ Cancelando agendamento com ID: ${id}`);

        // Primeiro, tentar atualizar na API se possível
        try {
          const response = await fetch(
            `${CONFIG.API_BASE_URL}/api/appointments/${id}`,
            {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ status: "cancelled" }),
            },
          );

          if (response.ok) {
            console.log("✅ Agendamento cancelado na API com sucesso");
          } else {
            console.warn(
              "⚠️ Não foi possível cancelar na API, continuando com localStorage",
            );
          }
        } catch (apiError) {
          console.warn(
            "⚠️ Erro ao cancelar na API, continuando com localStorage:",
            apiError,
          );
        }

        // Obter agendamentos atualizados
        let appointments = await this.getAppointments();

        // Se a API não foi atualizada, usar dados do localStorage
        const appointment = appointments.find((apt) => apt.id === id);
        if (!appointment || appointment.status !== "cancelled") {
          console.log("🔄 Usando dados do localStorage para cancelamento");
          appointments = JSON.parse(
            localStorage.getItem("clinica_appointments") || "[]",
          );
        }

        const appointmentToCancel = appointments.find((apt) => apt.id === id);

        if (appointmentToCancel) {
          console.log("📋 Agendamento encontrado:", appointmentToCancel);

          // Atualizar status
          appointmentToCancel.status = "cancelled";

          // Salvar no localStorage
          localStorage.setItem(
            "clinica_appointments",
            JSON.stringify(appointments),
          );

          // Atualizar na memória
          this.appointments = appointments;

          // Forçar atualização da interface admin se estiver ativa
          if (window.location.pathname.includes("admin.html")) {
            await this.loadAdminDashboard();
          }

          // Limpar cache de disponibilidade para forçar recálculo
          this.clearAvailabilityCache();

          // Atualizar interface de agendamentos
          const filteredAppointments = await this.getAppointmentsByPhone(
            appointmentToCancel.phone,
          );
          this.displayAppointments(filteredAppointments);

          console.log("✅ Agendamento cancelado com sucesso!");
          this.showNotification(
            "Agendamento cancelado com sucesso!",
            "warning",
            "Cancelado! ⏸️",
          );
        } else {
          console.warn("⚠️ Agendamento não encontrado");
          alert("Agendamento não encontrado!");
        }
      } catch (error) {
        console.error("❌ Erro ao cancelar agendamento:", error);
        alert("Erro ao cancelar agendamento: " + error.message);
      }
    }
  }

  async deleteClient(phone) {
    const confirmed = await this.showCustomConfirm(
      "Tem certeza que deseja excluir este cliente? Todos os agendamentos relacionados também serão excluídos.",
      "Excluir Cliente",
      "🗑️",
    );

    if (confirmed) {
      try {
        console.log(`🗑️ Excluindo cliente com telefone: ${phone}`);

        // Remove cliente
        const clients = await this.getClients();
        const filteredClients = clients.filter((c) => c.phone !== phone);
        localStorage.setItem(
          "clinica_clients",
          JSON.stringify(filteredClients),
        );

        // Remove agendamentos relacionados
        let appointments = await this.getAppointments();

        // Se a API não foi atualizada, usar dados do localStorage
        if (appointments.find((apt) => apt.phone === phone)) {
          console.log(
            "🔄 Usando dados do localStorage para exclusão de cliente",
          );
          appointments = JSON.parse(
            localStorage.getItem("clinica_appointments") || "[]",
          );
        }

        const filteredAppointments = appointments.filter(
          (apt) => apt.phone !== phone,
        );
        localStorage.setItem(
          "clinica_appointments",
          JSON.stringify(filteredAppointments),
        );

        // Atualizar na memória
        this.appointments = filteredAppointments;

        // Forçar atualização das interfaces com dados locais
        this.displayClients(filteredClients);
        this.displayAdminAppointments(filteredAppointments);
        await this.updateStatistics();

        console.log("✅ Cliente excluído com sucesso!");
        this.showNotification(
          "Cliente excluído com sucesso!",
          "success",
          "Removido! 🗑️",
        );
      } catch (error) {
        console.error("❌ Erro ao excluir cliente:", error);
        alert("Erro ao excluir cliente: " + error.message);
      }
    }
  }

  // Renderizar serviços na grade
  renderServicesGrid() {
    console.log("🎨 [renderServicesGrid] Iniciando renderização...");
    console.log("🎨 [renderServicesGrid] this.services:", this.services);
    console.log(
      "🎨 [renderServicesGrid] this.services.length:",
      this.services?.length,
    );
    console.log(
      "🎨 [renderServicesGrid] Tipo de this.services:",
      Array.isArray(this.services) ? "Array" : typeof this.services,
    );

    const servicesGrid = document.getElementById("servicesGrid");
    if (!servicesGrid) {
      console.error(
        "❌ [renderServicesGrid] Container de serviços não encontrado!",
      );
      console.error("❌ [renderServicesGrid] Tentando novamente em 500ms...");
      // Tentar novamente após um delay
      setTimeout(() => {
        const retryGrid = document.getElementById("servicesGrid");
        if (retryGrid) {
          console.log(
            "✅ [renderServicesGrid] Container encontrado na segunda tentativa!",
          );
          this.renderServicesGrid();
        } else {
          console.error(
            "❌ [renderServicesGrid] Container ainda não encontrado após retry!",
          );
          console.error(
            "❌ [renderServicesGrid] Verificando se a página está correta...",
          );
          console.error(
            "❌ [renderServicesGrid] URL atual:",
            window.location.href,
          );
          console.error("❌ [renderServicesGrid] Elementos na página:", {
            body: document.body ? "✅" : "❌",
            servicesGridSection: document.querySelector(
              ".services-grid-section",
            )
              ? "✅"
              : "❌",
            allSections: document.querySelectorAll("section").length,
          });
        }
      }, 500);
      return;
    }

    console.log("🎨 [renderServicesGrid] Renderizando grade de serviços...");
    console.log(
      "🎨 [renderServicesGrid] Serviços para renderizar:",
      this.services,
    );
    console.log("🎨 [renderServicesGrid] Container encontrado:", servicesGrid);

    servicesGrid.innerHTML = "";

    if (!this.services || this.services.length === 0) {
      console.warn("⚠️ [renderServicesGrid] Nenhum serviço encontrado!");
      console.warn("⚠️ [renderServicesGrid] this.services:", this.services);
      servicesGrid.innerHTML = "<p>Nenhum serviço disponível no momento.</p>";
      return;
    }

    let renderedCount = 0;
    this.services.forEach((service, index) => {
      try {
        console.log(
          `🎯 [renderServicesGrid] Renderizando serviço ${index + 1}:`,
          service,
        );
        console.log(
          `🎯 [renderServicesGrid] ID: ${service.id}, Nome: ${service.name}, Preço: ${service.price}`,
        );

        const serviceCard = document.createElement("div");
        serviceCard.className = "service-card";
        serviceCard.setAttribute("data-service-id", service.id);

        const serviceImage = this.getServiceImage(service.name);
        console.log(
          `🖼️ [renderServicesGrid] Imagem do serviço ${service.name}:`,
          serviceImage,
        );

        serviceCard.innerHTML = `
              <div class="service-image">
                  <img src="${serviceImage}" alt="${
          service.name
        }" class="service-img" loading="lazy">
              </div>
              <div class="service-card-content">
                  <h4>${service.name || "Serviço sem nome"}</h4>
                  <div class="price">R$ ${(
                    parseFloat(service.price) || 0
                  ).toFixed(2)}</div>
                  <div class="duration">${service.duration || 0} minutos</div>
                  <p>${service.description || "Sem descrição"}</p>
                  <button class="book-btn" onclick="if(window.clinica){window.clinica.openDateSelection(${
                    service.id
                  });}else{console.error('clinica não encontrado');}" type="button">
                      <i class="fas fa-calendar-plus"></i> Agendar
                  </button>
              </div>
          `;

        servicesGrid.appendChild(serviceCard);
        renderedCount++;

        // Verificar se o card foi realmente adicionado
        const addedCard = servicesGrid.querySelector(
          `[data-service-id="${service.id}"]`,
        );
        console.log(
          `✅ [renderServicesGrid] Serviço ${index + 1} adicionado ao DOM:`,
          addedCard ? "✅" : "❌",
        );
        if (addedCard) {
          const cardStyle = window.getComputedStyle(addedCard);
          console.log(`🔍 [renderServicesGrid] Card ${index + 1} estilos:`, {
            display: cardStyle.display,
            visibility: cardStyle.visibility,
            opacity: cardStyle.opacity,
            height: cardStyle.height,
            width: cardStyle.width,
          });
        }
      } catch (error) {
        console.error(
          `❌ [renderServicesGrid] Erro ao renderizar serviço ${index + 1}:`,
          error,
        );
        console.error(`❌ [renderServicesGrid] Stack:`, error.stack);
      }
    });

    console.log(
      `✅ [renderServicesGrid] ${renderedCount}/${this.services.length} serviços renderizados com sucesso!`,
    );

    // Verificar se os elementos estão visíveis
    const cards = servicesGrid.querySelectorAll(".service-card");
    console.log(
      `🔍 [renderServicesGrid] Cards encontrados no DOM: ${cards.length}`,
    );
    cards.forEach((card, index) => {
      const isVisible = card.offsetParent !== null;
      const display = window.getComputedStyle(card).display;
      console.log(
        `🔍 [renderServicesGrid] Card ${
          index + 1
        }: visível=${isVisible}, display=${display}`,
      );
    });
  }

  // Abrir seleção de data
  openDateSelection(serviceId) {
    console.log("🔘 [openDateSelection] Botão Agendar clicado!");
    console.log(
      "🔘 [openDateSelection] serviceId recebido:",
      serviceId,
      "tipo:",
      typeof serviceId,
    );
    console.log("🔘 [openDateSelection] this.services:", this.services);

    // Converter para número se necessário
    const id = typeof serviceId === "string" ? parseInt(serviceId) : serviceId;
    console.log("🔘 [openDateSelection] ID convertido:", id);

    const service = this.services.find((s) => {
      const serviceIdNum = typeof s.id === "string" ? parseInt(s.id) : s.id;
      return serviceIdNum === id;
    });

    if (!service) {
      console.error("❌ [openDateSelection] Serviço não encontrado!");
      console.error("❌ [openDateSelection] ID procurado:", id);
      console.error(
        "❌ [openDateSelection] IDs disponíveis:",
        this.services.map((s) => s.id),
      );
      alert("Erro: Serviço não encontrado. Recarregue a página.");
      return;
    }

    console.log("✅ [openDateSelection] Serviço encontrado:", service.name);

    // Salvar serviço selecionado
    this.selectedService = service;

    // Mostrar modal de seleção de data
    this.showDateSelectionModal();
  }

  // Mostrar modal de seleção de data com calendário visual
  showDateSelectionModal() {
    console.log("📅 Abrindo modal com calendário visual...");
    console.log(
      "📅 [showDateSelectionModal] this.selectedService:",
      this.selectedService,
    );

    // Validar se o serviço foi selecionado
    if (!this.selectedService) {
      console.error("❌ [showDateSelectionModal] Nenhum serviço selecionado!");
      alert("Erro: Nenhum serviço selecionado. Por favor, tente novamente.");
      return;
    }

    const modal = document.getElementById("bookingModal");
    if (!modal) {
      console.error("❌ Modal bookingModal não encontrado!");
      return;
    }

    // Preencher informações do serviço no preview
    const serviceNameEl = document.getElementById("modalServiceName");
    const serviceDurationEl = document.getElementById("modalServiceDuration");
    const servicePriceEl = document.getElementById("modalServicePrice");
    const serviceDescriptionEl = document.getElementById(
      "modalServiceDescription",
    );
    const serviceImageEl = document.getElementById("serviceImage");

    if (serviceNameEl)
      serviceNameEl.textContent = this.selectedService?.name || "Serviço";
    if (serviceDurationEl)
      serviceDurationEl.textContent = `${
        this.selectedService?.duration || 0
      } min`;
    if (servicePriceEl)
      servicePriceEl.textContent = this.formatPrice(
        this.selectedService?.price,
      );
    if (serviceDescriptionEl)
      serviceDescriptionEl.textContent =
        this.selectedService?.description || "";

    if (serviceImageEl) {
      serviceImageEl.innerHTML = `<i class="${this.getServiceIcon(
        this.selectedService?.name || "",
      )}"></i>`;
    }

    // Mostrar apenas a seção de seleção de data (calendário)
    this.showSection("dateSelectionContent");

    // Inicializar calendário
    this.calendarCurrentMonth = new Date();
    this.updateCalendarTitle();
    this.generateCalendar();

    // Mostrar modal
    modal.style.display = "block";

    console.log("✅ Modal com calendário aberto!");
  }

  // Carregar datas disponíveis
  loadAvailableDates() {
    const availableDatesContainer = document.getElementById("availableDates");
    if (!availableDatesContainer) return;

    const availableDates = this.getAvailableDates();

    availableDatesContainer.innerHTML = "";

    if (availableDates.length === 0) {
      availableDatesContainer.innerHTML = `
            <div class="no-dates">
                <p>Nenhuma data disponível para este serviço.</p>
                <p>Tente selecionar outro serviço ou entre em contato conosco.</p>
            </div>
        `;
      return;
    }

    availableDates.forEach((date) => {
      const totalSlots = this.generateAvailableTimeSlots(date).length;
      const availableSlots = this.getAvailableSlotsForDate(date);
      const dateCard = document.createElement("div");
      dateCard.className = "date-card";

      // Verificar se é hoje
      const today = new Date();
      const isToday = date.toDateString() === today.toDateString();
      const todayLabel = isToday ? " (Hoje)" : "";

      // Mostrar informações sobre disponibilidade
      let availabilityText = "";
      if (availableSlots === 0) {
        availabilityText = `<span class="availability-status unavailable">Dia completo</span>`;
      } else {
        availabilityText = `<span class="availability-status available">Disponível</span>`;
      }

      dateCard.innerHTML = `
            <div class="date-info">
                <span class="day">${this.formatDay(date)}${todayLabel}</span>
                <span class="date">${this.formatDate(date)}</span>
                ${availabilityText}
            </div>
            <button class="btn-primary" onclick="clinica.selectDate('${date.toISOString()}')">
                Selecionar
            </button>
        `;

      // Destacar hoje
      if (isToday) {
        dateCard.style.borderColor = "#4c51bf";
        dateCard.style.backgroundColor = "#f0f4ff";
      }

      availableDatesContainer.appendChild(dateCard);
    });
  }

  // Obter datas disponíveis (incluindo hoje e próximos 30 dias)
  getAvailableDates() {
    const dates = [];
    const today = new Date();

    // Incluir hoje (i = 0) e próximos 30 dias
    for (let i = 0; i <= 30; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);

      // Sempre incluir a data se houver pelo menos um horário possível
      // (mesmo que ocupado, pode ter outros horários livres)
      if (this.selectedService) {
        const totalSlots = this.generateAvailableTimeSlots(date).length;
        if (totalSlots > 0) {
          dates.push(date);
        }
      }
    }

    return dates;
  }

  // Obter número de horários disponíveis para uma data
  // Agora considera TODOS os serviços - se qualquer serviço estiver ocupado, o horário fica indisponível
  getAvailableSlotsForDate(date) {
    const availableSlots = this.generateAvailableTimeSlots(date);
    let availableCount = 0;

    // Verificar cada horário considerando a duração do serviço selecionado
    // Mas agora verifica conflitos com TODOS os serviços existentes
    for (const slot of availableSlots) {
      if (
        this.selectedService &&
        this.isTimeSlotAvailableForService(
          date,
          slot,
          this.selectedService.duration,
        )
      ) {
        availableCount++;
      }
    }

    return availableCount;
  }

  // Obter horários disponíveis para uma data (retorna array de horários)
  // Agora usa a API Python para verificar disponibilidade
  async getAvailableTimeSlotsForDate(date) {
    try {
      const dateString =
        date instanceof Date
          ? date.toISOString().split("T")[0]
          : date.split("T")[0];

      // IMPORTANTE: Sempre usar timestamp para evitar cache e garantir dados atualizados
      const timestamp = Date.now();
      const url = `${CONFIG.API_BASE_URL}/api/appointments/availability/${dateString}?duration=${this.selectedService.duration}&t=${timestamp}`;

      console.log(
        `🔍 [getAvailableTimeSlotsForDate] Buscando disponibilidade da API para ${dateString}`,
      );
      console.log(`🔍 [getAvailableTimeSlotsForDate] URL: ${url}`);

      const response = await fetch(url, {
        method: "GET",
        cache: "no-store", // Forçar sem cache
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
          Expires: "0",
        },
      });

      if (!response.ok) {
        console.error(
          `❌ [getAvailableTimeSlotsForDate] API retornou erro: ${response.status}`,
        );
        throw new Error("Erro ao buscar disponibilidade");
      }

      const data = await response.json();
      console.log(
        `✅ [getAvailableTimeSlotsForDate] API retornou ${
          data.availableSlots?.length || 0
        } horários disponíveis para ${dateString}`,
      );
      console.log(
        `📋 [getAvailableTimeSlotsForDate] Horários disponíveis:`,
        data.availableSlots,
      );

      return data.availableSlots || [];
    } catch (error) {
      console.error(
        "❌ [getAvailableTimeSlotsForDate] Erro ao buscar disponibilidade da API:",
        error,
      );
      console.log("🔄 [getAvailableTimeSlotsForDate] Usando fallback local...");
      // Fallback para método local
      return this.getAvailableTimeSlotsForDateLocal(date);
    }
  }

  // Método local como fallback
  getAvailableTimeSlotsForDateLocal(date) {
    const dateString =
      date instanceof Date
        ? date.toISOString().split("T")[0]
        : date.split("T")[0];
    const availableSlots = this.generateAvailableTimeSlots(date);
    const availableTimes = [];

    console.log(
      `🔍 [getAvailableTimeSlotsForDateLocal] Fallback local - Verificando disponibilidade para data: ${dateString}`,
    );
    console.log(
      `🔍 [getAvailableTimeSlotsForDateLocal] Total de agendamentos na memória: ${this.appointments.length}`,
    );
    console.log(
      `🔍 [getAvailableTimeSlotsForDateLocal] Horários possíveis:`,
      availableSlots,
    );

    for (const slot of availableSlots) {
      const isAvailable = this.isTimeSlotAvailableForService(
        date,
        slot,
        this.selectedService.duration,
      );

      if (isAvailable) {
        availableTimes.push(slot);
        console.log(
          `✅ [getAvailableTimeSlotsForDateLocal] ${slot} - Disponível`,
        );
      } else {
        console.log(
          `❌ [getAvailableTimeSlotsForDateLocal] ${slot} - Indisponível (já ocupado)`,
        );
      }
    }

    console.log(
      `📊 [getAvailableTimeSlotsForDateLocal] Total de horários disponíveis: ${availableTimes.length}`,
    );
    console.log(
      `📊 [getAvailableTimeSlotsForDateLocal] Horários disponíveis:`,
      availableTimes,
    );
    return availableTimes;
  }

  // Selecionar data
  async selectDate(dateString) {
    const selectedDate = this.parseLocalDate(dateString);
    this.selectedDate = selectedDate;

    // Mostrar seleção de horário
    await this.showTimeSelectionModal();
  }

  // Mostrar modal de seleção de horário
  async showTimeSelectionModal() {
    const modal = document.getElementById("bookingModal");
    if (!modal) return;

    // Usar o novo método que já filtra horários disponíveis
    const freeSlots = await this.getAvailableTimeSlotsForDate(
      this.selectedDate,
    );

    modal.innerHTML = `
        <div class="modal-content booking-modal">
            <span class="close">&times;</span>
            <div class="time-selection-content">
                <div class="service-preview">
                    <div class="service-image">
                        <i class="${this.getServiceIcon(
                          this.selectedService.name,
                        )}"></i>
                    </div>
                    <div class="service-details">
                        <h3>${this.selectedService.name}</h3>
                        <div class="service-info">
                            <span class="duration"><i class="fas fa-clock"></i> ${
                              this.selectedService.duration
                            } min</span>
                            <span class="price"><i class="fas fa-tag"></i> R$ ${this.formatPrice(
                              this.selectedService?.price,
                            )}</span>
                        </div>
                        <p>${this.selectedService.description}</p>
                    </div>
                </div>
                
                <div class="time-selection">
                    <h4>Horários disponíveis para ${this.formatDate(
                      this.selectedDate,
                    )}</h4>
                    <div class="available-times" id="availableTimes">
                        <!-- Horários disponíveis serão carregados aqui -->
                    </div>
                </div>
            </div>
        `;

    // Carregar horários disponíveis
    this.loadAvailableTimes(freeSlots);

    // Adicionar evento de fechar
    const closeBtn = modal.querySelector(".close");
    if (closeBtn) {
      closeBtn.onclick = () => this.closeModal();
    }
  }

  // Carregar horários disponíveis
  async loadAvailableTimes(availableSlots) {
    const availableTimesContainer = document.getElementById("availableTimes");
    if (!availableTimesContainer) return;

    availableTimesContainer.innerHTML = "";

    console.log(
      `Carregando horários para data: ${
        this.selectedDate.toISOString().split("T")[0]
      }`,
    );
    console.log(`Horários disponíveis recebidos:`, availableSlots);

    if (availableSlots.length === 0) {
      console.log(`❌ Nenhum horário disponível encontrado`);
      availableTimesContainer.innerHTML = `
            <div class="no-times">
                <p>Nenhum horário disponível para esta data.</p>
                <button class="btn-secondary" onclick="clinica.showDateSelectionModal()">
                    Escolher outra data
                </button>
            </div>
        `;
      return;
    }

    // Mostrar horários em pills horizontais
    console.log(`Horários disponíveis para seleção:`, availableSlots);

    availableSlots.forEach((time) => {
      const endTime = this.addMinutes(time, this.selectedService.duration);

      const timePill = document.createElement("div");
      timePill.className = "time-slot-pill available";
      timePill.onclick = () => this.selectTime(time);

      timePill.innerHTML = `
          <span class="time-text">${time}</span>
      `;

      availableTimesContainer.appendChild(timePill);
    });
  }

  // Selecionar horário
  selectTime(time) {
    this.selectedTime = time;

    // Mostrar formulário de dados pessoais
    this.showPersonalDataForm();
  }

  // Mostrar formulário de dados pessoais
  showPersonalDataForm() {
    const modal = document.getElementById("bookingModal");
    if (!modal) return;

    modal.innerHTML = `
        <div class="modal-content booking-modal">
            <span class="close">&times;</span>
            <div class="personal-data-content">
                <div class="service-preview">
                    <div class="service-image">
                        <i class="${this.getServiceIcon(
                          this.selectedService.name,
                        )}"></i>
                    </div>
                    <div class="service-details">
                        <h3>${this.selectedService.name}</h3>
                        <div class="service-info">
                            <span class="duration"><i class="fas fa-clock"></i> ${
                              this.selectedService.duration
                            } min</span>
                            <span class="price"><i class="fas fa-tag"></i> R$ ${this.formatPrice(
                              this.selectedService?.price,
                            )}</span>
                        </div>
                        <p>${this.selectedService.description}</p>
                    </div>
                </div>
                
                <div class="appointment-summary">
                    <h4>Resumo do Agendamento</h4>
                    <div class="summary-item">
                        <span class="label">Data:</span>
                        <span class="value">${this.formatDate(
                          this.selectedDate,
                        )}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Horário:</span>
                        <span class="value">${this.selectedTime}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Serviço:</span>
                        <span class="value">${this.selectedService.name}</span>
                    </div>
                    <div class="summary-item">
                        <span class="label">Valor:</span>
                        <span class="value">R$ ${this.formatPrice(
                          this.selectedService?.price,
                        )}</span>
                    </div>
                </div>
                
                <form id="personalDataForm" class="personal-data-form">
                    <div class="form-group">
                        <label for="name">Nome completo:</label>
                        <input type="text" id="name" name="name" required placeholder="Digite seu nome completo">
                    </div>
                    
                    <div class="form-group">
                        <label for="phone">Telefone:</label>
                        <input type="tel" id="phone" name="phone" required placeholder="(11) 99999-9999">
                    </div>
                    

                    
                    <div class="form-group">
                        <label for="notes">Observações (opcional):</label>
                        <textarea id="notes" name="notes" rows="3" placeholder="Alguma observação especial..."></textarea>
                    </div>
                    
                    <button type="submit" class="btn-primary">
                        <i class="fas fa-calendar-check"></i> Confirmar Agendamento
                    </button>
                </form>
            </div>
        `;

    // Adicionar evento de fechar
    const closeBtn = modal.querySelector(".close");
    if (closeBtn) {
      closeBtn.onclick = () => this.closeModal();
    }

    // Adicionar evento de submit do formulário
    const form = document.getElementById("personalDataForm");
    if (form) {
      form.onsubmit = (e) => this.handlePersonalDataSubmit(e);
    }
  }

  // Processar envio do formulário de dados pessoais
  async handlePersonalDataSubmit(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const name = formData.get("name");
    const phone = formData.get("phone");
    const notes = formData.get("notes");

    if (!name || !phone) {
      this.showNotification(
        "Por favor, preencha nome e telefone.",
        "warning",
        "Dados Incompletos! 📝",
      );
      return;
    }

    // Criar agendamento
    const appointment = {
      serviceId: this.selectedService.id,
      serviceName: this.selectedService.name,
      date: this.selectedDate.toISOString().split("T")[0],
      time: this.selectedTime,
      name: name,
      phone: phone,
      notes: notes,
      duration: this.selectedService.duration,
    };

    // Salvar agendamento via API
    const result = await this.saveAppointment(appointment);

    // Verificar se result é true (retorno antigo) ou objeto com success (retorno novo)
    if (result === true || (result && result.success)) {
      // Recarregar agendamentos da API com forceRefresh para garantir dados atualizados
      console.log("🔄 Recarregando agendamentos após salvar...");
      try {
        this.appointments = await this.getAppointments(true);
        console.log("✅ Agendamentos recarregados:", this.appointments.length);

        // Atualizar calendário se estiver visível
        const calendarContainer = document.querySelector(".calendar-container");
        if (calendarContainer) {
          console.log("🔄 Atualizando calendário após salvar agendamento...");
          this.generateCalendar();
        }
      } catch (reloadError) {
        console.warn(
          "⚠️ Erro ao recarregar agendamentos (não crítico):",
          reloadError,
        );
      }

      // Mostrar confirmação
      this.showConfirmationModal(appointment);

      // Limpar seleções
      this.selectedService = null;
      this.selectedDate = null;
      this.selectedTime = null;

      // WhatsApp já foi aberto automaticamente no saveAppointment
      console.log("✅ Agendamento salvo e WhatsApp aberto automaticamente!");
    } else {
      // Mostrar erro só se ainda não mostramos uma notificação (ex.: conflito ou falha da API)
      if (!result || !result.alreadyNotified) {
        const errorMsg = result?.error || "Erro ao salvar agendamento";
        this.showNotification(errorMsg, "error", "Ops! 😅");
      }
    }
  }

  // Mostrar modal de confirmação
  showConfirmationModal(appointment) {
    const modal = document.getElementById("bookingModal");
    if (!modal) return;

    modal.innerHTML = `
        <div class="modal-content confirmation-modal">
            <div class="confirmation-content">
                <div class="success-icon">
                    <i class="fas fa-check-circle"></i>
                </div>
                <h3>Agendamento Confirmado!</h3>
                <div class="confirmation-details">
                    <p><strong>Serviço:</strong> ${appointment.serviceName}</p>
                    <p><strong>Data:</strong> ${((d) => {
                      const local = this.parseLocalDate(appointment.date);
                      return local
                        ? this.formatDate(local)
                        : appointment.date || "—";
                    })()}</p>
                    <p><strong>Horário:</strong> ${appointment.time}</p>
                    <p><strong>Nome:</strong> ${appointment.name}</p>
                    <p><strong>Telefone:</strong> ${appointment.phone}</p>
                </div>
                <p class="confirmation-message">
                    Seu agendamento foi realizado com sucesso! 
                    Foi aberto o WhatsApp para enviar a confirmação à empreendedora (Izabela).
                </p>
                        <button class="btn-primary" onclick="clinica.closeModal()">
            <i class="fas fa-home"></i> Voltar ao Início
        </button>

            </div>
        </div>
    `;
  }

  // Fechar modal
  closeModal() {
    const modal = document.getElementById("bookingModal");
    if (modal) {
      modal.style.display = "none";
    }
  }

  // Converte string "YYYY-MM-DD" em Date no fuso local (evita dia anterior no resumo)
  parseLocalDate(dateString) {
    if (!dateString) return null;
    const str =
      typeof dateString === "string" ? dateString : String(dateString);
    const [y, m, d] = str.split("T")[0].split("-").map(Number);
    if (!y || !m || !d) return new Date(str);
    return new Date(y, m - 1, d);
  }

  // Formatar data para exibição
  formatDate(date) {
    const options = {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    };
    return date.toLocaleDateString("pt-BR", options);
  }

  // Formatar dia da semana
  formatDay(date) {
    const options = { weekday: "short" };
    return date.toLocaleDateString("pt-BR", options);
  }

  // WhatsApp da profissional (dono do sistema) — não enviar para o número da cliente
  getWhatsAppUrlForOwner(appointment) {
    const ownerNumber = (
      typeof CONFIG !== "undefined" && CONFIG.OWNER_WHATSAPP
        ? CONFIG.OWNER_WHATSAPP
        : "5511900000000"
    ).replace(/\D/g, "");
    const dataBR = appointment.date
      ? this.formatDate(this.parseLocalDate(appointment.date))
      : "—";
    const serviceName =
      appointment.serviceName || appointment.service_name || "—";
    const msg = `📋 *NOVO AGENDAMENTO*

👤 *Cliente:* ${appointment.name || "—"}
📱 *Telefone:* ${appointment.phone || "—"}
💅 *Serviço:* ${serviceName}
📅 *Data:* ${dataBR}
⏰ *Horário:* ${appointment.time || "—"}
${appointment.notes ? `📝 *Observações:* ${appointment.notes}` : ""}`;
    return `https://wa.me/${ownerNumber}?text=${encodeURIComponent(msg)}`;
  }

  // Obter horários reservados para uma data
  getBookedSlotsForDate(date) {
    const dateString =
      date instanceof Date
        ? date.toISOString().split("T")[0]
        : date.split("T")[0];
    return this.appointments
      .filter((apt) => {
        // Normalizar data do agendamento
        const aptDate = apt.date ? apt.date.split("T")[0] : apt.date;
        // Normalizar status - apenas confirmados bloqueiam
        const normalizedStatus = this.normalizeStatus(apt.status);
        return aptDate === dateString && normalizedStatus === "confirmed";
      })
      .map((apt) => apt.time);
  }

  // Verificar se um horário está disponível considerando a duração do serviço
  isTimeSlotAvailable(date, time, serviceDuration) {
    const dateString = date.toISOString().split("T")[0];
    const startTime = time;
    const endTime = this.addMinutes(time, serviceDuration);

    // Buscar agendamentos confirmados para esta data
    // IMPORTANTE: Normalizar status e considerar apenas agendamentos confirmados
    const bookedAppointments = this.appointments.filter((apt) => {
      // Normalizar data do agendamento (pode vir como ISO string ou apenas data)
      const aptDate = apt.date ? apt.date.split("T")[0] : apt.date;

      // Normalizar status
      const normalizedStatus = this.normalizeStatus(apt.status);

      // Apenas agendamentos confirmados bloqueiam horários (não cancelados, não concluídos)
      const isConfirmed = normalizedStatus === "confirmed";
      const isSameDate = aptDate === dateString;

      return isSameDate && isConfirmed;
    });

    // Verificar se há sobreposição com algum agendamento existente
    for (const appointment of bookedAppointments) {
      const appointmentStart = appointment.time;
      const appointmentEnd = this.addMinutes(
        appointmentStart,
        appointment.duration,
      );

      // Verificar se há sobreposição (lógica do Booky)
      // Se o novo agendamento começa antes do existente terminar E termina depois do existente começar
      if (startTime < appointmentEnd && endTime > appointmentStart) {
        return false; // Há sobreposição
      }
    }

    return true; // Horário disponível
  }

  // Verificar se um horário específico está disponível (método auxiliar)
  // Agora considera TODOS os serviços - se qualquer serviço estiver ocupado, o horário fica indisponível
  isTimeSlotAvailableForService(date, time, serviceDuration) {
    const dateString =
      date instanceof Date
        ? date.toISOString().split("T")[0]
        : date.split("T")[0];
    const startTime = time;
    const endTime = this.addMinutes(time, serviceDuration);

    // Buscar agendamentos que ocupam horário nesta data (qualquer status exceto cancelado)
    const bookedAppointments = this.appointments.filter((apt) => {
      const aptDate = apt.date ? apt.date.split("T")[0] : apt.date;
      const normalizedStatus = (this.normalizeStatus(apt.status) || "").toLowerCase();
      const isCancelled = ["cancelled", "cancelado", "cancel"].includes(normalizedStatus);
      const isSameDate = aptDate === dateString;
      return isSameDate && !isCancelled;
    });

    // Debug: mostrar informações sobre agendamentos existentes
    console.log(
      `🔍 [isTimeSlotAvailableForService] Verificando horário ${time} para data ${dateString}`,
    );
    console.log(
      `🔍 [isTimeSlotAvailableForService] Horário de início: ${startTime}, Horário de fim: ${endTime}`,
    );
    console.log(
      `🔍 [isTimeSlotAvailableForService] Total de agendamentos na memória: ${this.appointments.length}`,
    );
    console.log(
      `🔍 [isTimeSlotAvailableForService] Agendamentos confirmados para esta data:`,
      bookedAppointments,
    );

    // Debug detalhado: mostrar todos os agendamentos da data
    const allDateAppointments = this.appointments.filter((apt) => {
      const aptDate = apt.date ? apt.date.split("T")[0] : apt.date;
      return aptDate === dateString;
    });
    console.log(
      `🔍 [isTimeSlotAvailableForService] TODOS os agendamentos da data ${dateString}:`,
      allDateAppointments.map((apt) => ({
        id: apt.id,
        time: apt.time,
        status: apt.status,
        normalizedStatus: this.normalizeStatus(apt.status),
        name: apt.name,
      })),
    );

    // Se não há agendamentos, o horário está disponível
    if (bookedAppointments.length === 0) {
      console.log(`✅ Horário ${time} está disponível (sem agendamentos)`);
      return true;
    }

    // Verificar se há sobreposição com QUALQUER agendamento existente
    for (const appointment of bookedAppointments) {
      const appointmentStart = appointment.time;
      // Garantir que duration existe, usar 120 como padrão se não houver
      const appointmentDuration = appointment.duration || 120;
      const appointmentEnd = this.addMinutes(
        appointmentStart,
        appointmentDuration,
      );

      console.log(
        `🔍 [isTimeSlotAvailableForService] Comparando com agendamento: ${appointmentStart} - ${appointmentEnd} (duração: ${appointmentDuration}min)`,
      );

      // Verificação 1: Horário exato igual (mesmo horário de início)
      if (startTime === appointmentStart) {
        console.log(
          `❌ [isTimeSlotAvailableForService] CONFLITO: Horário exato igual - ${startTime} já está reservado`,
        );
        return false;
      }

      // Verificação 2: Sobreposição geral (existing_start < new_end AND existing_end > new_start)
      // Isso cobre todos os casos: parcialmente sobrepostos, completamente dentro, etc.
      if (startTime < appointmentEnd && endTime > appointmentStart) {
        console.log(
          `❌ [isTimeSlotAvailableForService] CONFLITO DETECTADO: ${startTime} - ${endTime} conflita com ${appointmentStart} - ${appointmentEnd}`,
        );
        return false; // Horário indisponível - conflito com qualquer serviço
      }
    }

    console.log(`✅ Horário ${time} está disponível`);
    return true; // Horário disponível - não há conflitos
  }

  // Verificar se há conflito de horário (método auxiliar)
  // Agora considera TODOS os serviços - se qualquer serviço estiver ocupado, há conflito
  hasTimeConflict(date, time, serviceDuration) {
    const dateString = date.toISOString().split("T")[0];
    const startTime = time;
    const endTime = this.addMinutes(time, serviceDuration);

    // Buscar agendamentos confirmados para esta data (TODOS os serviços)
    const bookedAppointments = this.appointments.filter(
      (apt) => apt.date === dateString && apt.status !== "cancelled",
    );

    // Verificar se há sobreposição com QUALQUER agendamento existente
    for (const appointment of bookedAppointments) {
      const appointmentStart = appointment.time;
      const appointmentEnd = this.addMinutes(
        appointmentStart,
        appointment.duration,
      );

      // Lógica de sobreposição simplificada: se há qualquer interseção entre os horários
      if (startTime < appointmentEnd && endTime > appointmentStart) {
        return true; // Há conflito com qualquer serviço
      }
    }

    return false; // Não há conflito
  }

  // Buscar informações sobre o agendamento conflitante
  getConflictingAppointment(date, time, serviceDuration) {
    const dateString = date.toISOString().split("T")[0];
    const startTime = time;
    const endTime = this.addMinutes(time, serviceDuration);

    // Buscar agendamentos confirmados para esta data (TODOS os serviços)
    const bookedAppointments = this.appointments.filter(
      (apt) => apt.date === dateString && apt.status !== "cancelled",
    );

    // Verificar se há sobreposição com QUALQUER agendamento existente
    for (const appointment of bookedAppointments) {
      const appointmentStart = appointment.time;
      const appointmentEnd = this.addMinutes(
        appointmentStart,
        appointment.duration,
      );

      // Lógica de sobreposição simplificada: se há qualquer interseção entre os horários
      if (startTime < appointmentEnd && endTime > appointmentStart) {
        // Retornar informações sobre o agendamento conflitante
        const service = this.services.find(
          (s) => s.id == appointment.serviceId,
        );
        const client = this.clients.find((c) => c.id == appointment.clientId);

        return {
          serviceName: service ? service.name : "Serviço",
          clientName: client ? client.name : "Cliente",
          time: appointment.time,
          duration: appointment.duration,
        };
      }
    }

    return null; // Não há conflito
  }

  // Formatar preço de forma segura
  formatPrice(price) {
    try {
      if (price === null || price === undefined || price === "") {
        console.warn("⚠️ Preço inválido:", price);
        return "0,00";
      }

      // Converter para número
      const numPrice =
        typeof price === "string" ? parseFloat(price) : Number(price);

      if (isNaN(numPrice)) {
        console.warn("⚠️ Preço não é um número válido:", price);
        return "0,00";
      }

      return numPrice.toFixed(2).replace(".", ",");
    } catch (error) {
      console.error("❌ Erro ao formatar preço:", error);
      return "0,00";
    }
  }

  // Obter ícone para o serviço
  getServiceIcon(serviceName) {
    if (!serviceName) {
      console.warn("⚠️ Nome do serviço não fornecido para ícone");
      return "fas fa-spa";
    }

    const iconMap = {
      "Limpeza de Pele": "fas fa-spa",
      "Extensão de Cílios": "fas fa-eye",
      "Massagem Relaxante": "fas fa-hands",
      Depilação: "fas fa-cut",
      Hidratação: "fas fa-tint",
      Peeling: "fas fa-magic",
      "Tratamento Facial": "fas fa-smile",
      Manicure: "fas fa-hand-sparkles",
      Pedicure: "fas fa-shoe-prints",
      Sobrancelhas: "fas fa-eye-brow",
    };

    const icon = iconMap[serviceName];
    if (!icon) {
      console.log(
        `ℹ️ Ícone não encontrado para: ${serviceName}, usando padrão`,
      );
    }

    return icon || "fas fa-spa";
  }

  // Obter imagem para o serviço
  getServiceImage(serviceName) {
    if (!serviceName) {
      console.warn("⚠️ Nome do serviço não fornecido para imagem");
      return "sobre.jpg"; // Imagem padrão
    }

    const imageMap = {
      "Alongamento de Fibra de Vidro": "alongamento-fibra.jpg",
      "Alongamento em Gel": "alongamento-gel.jpg",
      "Esmaltação em Gel": "esmaltacao-gel.jpg",
      Blindagem: "blindagem.jpg",
      "Manutenção de Alongamento": "manutencao.jpg",
      "Manutenção de Blindagem": "manutencao-blindagem.jpg",
      // Fallbacks para outros nomes possíveis
      Manicure: "esmaltacao-gel.jpg",
      Pedicure: "esmaltacao-gel.jpg",
      "Nail art": "carrosel.jpg",
      "Banho de gel": "blindagem.jpg",
    };

    const image = imageMap[serviceName];
    if (!image) {
      console.log(
        `ℹ️ Imagem não encontrada para: ${serviceName}, usando padrão`,
      );
    }

    return image || "sobre.jpg";
  }

  // Gerar IDs únicos para agendamentos
  generateId() {
    return Date.now();
  }

  // Salvar agendamentos no localStorage
  saveAppointments() {
    localStorage.setItem(
      "clinica_appointments",
      JSON.stringify(this.appointments),
    );
  }

  // Adicionar minutos a um horário
  addMinutes(time, minutes) {
    const [hours, mins] = time.split(":").map(Number);
    const totalMinutes = hours * 60 + mins + minutes;
    const newHours = Math.floor(totalMinutes / 60);
    const newMins = totalMinutes % 60;
    return `${newHours.toString().padStart(2, "0")}:${newMins
      .toString()
      .padStart(2, "0")}`;
  }

  // Gerar horários disponíveis para uma data
  generateAvailableTimeSlots(date) {
    const slots = [];

    // Verificar dia da semana (0 = Domingo, 1 = Segunda, ..., 6 = Sábado)
    // IMPORTANTE: Usar UTC para evitar problemas de fuso horário
    const dateString =
      date instanceof Date ? date.toISOString().split("T")[0] : date;
    const dateObj = new Date(dateString + "T12:00:00Z"); // Usar meio-dia UTC para garantir dia correto
    const dayOfWeek = dateObj.getUTCDay();
    const isSunday = dayOfWeek === 0;
    const isMonday = dayOfWeek === 1;
    const isSaturday = dayOfWeek === 6;
    const isWeekday = dayOfWeek >= 2 && dayOfWeek <= 5; // Terça a Sexta (Segunda fechado)

    // DEBUG: Log detalhado para verificar detecção do dia
    console.log(
      `🔍 DEBUG generateAvailableTimeSlots - Data: ${dateString}, dayOfWeek: ${dayOfWeek}, isSaturday: ${isSaturday}`,
    );

    // Salão fechado domingo e segunda-feira
    if (isSunday || isMonday) {
      console.log(
        `🚫 Salão fechado - ${isSunday ? "Domingo" : "Segunda-feira"}`,
      );
      return []; // Retornar array vazio - sem horários disponíveis
    }

    // Horários de funcionamento
    // Terça a Sexta: 9h, 11h, 14h, 16h, 18h
    // Sábado: 9h, 11h, 14h
    const morningStart = 9;
    const morningEnd = 11;
    const afternoonStart = 14;
    const afternoonEnd = isSaturday ? 14 : 18; // Sábado só até 14h, semana até 18h
    const interval = 120; // 2 horas por serviço

    const dayName = isSaturday
      ? "Sábado"
      : isWeekday
      ? "Dia útil (Ter-Sex)"
      : "Domingo";
    console.log(
      `Gerando horários para data: ${
        date.toISOString().split("T")[0]
      } (${dayName})`,
    );
    console.log(
      `Horários de funcionamento: ${morningStart}h-${morningEnd}h e ${afternoonStart}h${
        isSaturday ? "" : `-${afternoonEnd}h`
      }`,
    );
    console.log(`Intervalo: ${interval} minutos (2 horas por serviço)`);

    // Verificar se é hoje
    const today = new Date();
    const isToday = date.toDateString() === today.toDateString();
    const currentHour = today.getHours();
    const currentMinute = today.getMinutes();

    console.log(`É hoje? ${isToday}`);
    if (isToday) {
      console.log(`Hora atual: ${currentHour}:${currentMinute}`);
    }

    // Período da manhã: 9h-11h (9h e 11h)
    for (let hour = morningStart; hour <= morningEnd; hour += 2) {
      const time = `${hour.toString().padStart(2, "0")}:00`;

      // Se for hoje, verificar se o horário já passou
      if (isToday) {
        const timeInMinutes = hour * 60;
        const currentTimeInMinutes = currentHour * 60 + currentMinute;

        // Adicionar margem de 30 minutos para hoje
        if (timeInMinutes <= currentTimeInMinutes + 30) {
          console.log(`⏰ ${time} - Horário já passou ou muito próximo (hoje)`);
          continue;
        }
      }

      if (this.selectedService) {
        const endTime = this.addMinutes(time, this.selectedService.duration);
        const endTimeHour = parseInt(endTime.split(":")[0]);
        // Permitir agendamento às 11h (termina às 13h)
        if (endTimeHour <= 13) {
          slots.push(time);
          console.log(`✅ Horário manhã adicionado: ${time} - ${endTime}`);
        } else {
          console.log(
            `❌ Horário manhã não cabe: ${time} - ${endTime} (termina às 13:00)`,
          );
        }
      } else {
        slots.push(time);
      }
    }

    // Período da tarde: 14h, 16h, 18h (terça a sexta) ou apenas 14h (sábado)
    if (isSaturday) {
      // Sábado: apenas 14h
      const time = "14:00";

      // Se for hoje, verificar se o horário já passou
      if (isToday) {
        const timeInMinutes = 14 * 60;
        const currentTimeInMinutes = currentHour * 60 + currentMinute;

        // Adicionar margem de 30 minutos para hoje
        if (timeInMinutes <= currentTimeInMinutes + 30) {
          console.log(`⏰ ${time} - Horário já passou ou muito próximo (hoje)`);
        } else {
          if (this.selectedService) {
            const endTime = this.addMinutes(
              time,
              this.selectedService.duration,
            );
            const endTimeHour = parseInt(endTime.split(":")[0]);
            if (endTimeHour <= 16) {
              slots.push(time);
              console.log(`✅ Horário sábado adicionado: ${time} - ${endTime}`);
            }
          } else {
            slots.push(time);
          }
        }
      } else {
        // Não é hoje
        if (this.selectedService) {
          const endTime = this.addMinutes(time, this.selectedService.duration);
          const endTimeHour = parseInt(endTime.split(":")[0]);
          if (endTimeHour <= 16) {
            slots.push(time);
            console.log(`✅ Horário sábado adicionado: ${time} - ${endTime}`);
          }
        } else {
          slots.push(time);
        }
      }
    } else {
      // Terça a Sexta: 14h, 16h, 18h
      for (let hour = afternoonStart; hour <= afternoonEnd; hour += 2) {
        const time = `${hour.toString().padStart(2, "0")}:00`;

        // Se for hoje, verificar se o horário já passou
        if (isToday) {
          const timeInMinutes = hour * 60;
          const currentTimeInMinutes = currentHour * 60 + currentMinute;

          // Adicionar margem de 30 minutos para hoje
          if (timeInMinutes <= currentTimeInMinutes + 30) {
            console.log(
              `⏰ ${time} - Horário já passou ou muito próximo (hoje)`,
            );
            continue;
          }
        }

        if (this.selectedService) {
          const endTime = this.addMinutes(time, this.selectedService.duration);
          const endTimeHour = parseInt(endTime.split(":")[0]);
          // Verificar limite baseado no dia
          const maxEndHour = 20; // Semana termina às 20h
          if (endTimeHour <= maxEndHour) {
            slots.push(time);
            console.log(`✅ Horário tarde adicionado: ${time} - ${endTime}`);
          } else {
            console.log(
              `❌ Horário tarde não cabe: ${time} - ${endTime} (termina às ${maxEndHour}:00)`,
            );
          }
        } else {
          slots.push(time);
        }
      }
    }

    console.log(`Total de horários gerados: ${slots.length}`);
    console.log(`Horários:`, slots);
    return slots;
  }

  // Atualizar informações do serviço
  updateServiceInfo() {
    const serviceName = document.getElementById("modalServiceName");
    const serviceDuration = document.getElementById("modalServiceDuration");
    const servicePrice = document.getElementById("modalServicePrice");
    const serviceDescription = document.getElementById(
      "modalServiceDescription",
    );
    const serviceImage = document.getElementById("serviceImage");

    if (serviceName) serviceName.textContent = this.selectedService.name;
    if (serviceDuration)
      serviceDuration.textContent = `${this.selectedService.duration} min`;
    if (servicePrice)
      servicePrice.textContent = this.formatPrice(this.selectedService?.price);
    if (serviceDescription)
      serviceDescription.textContent = this.selectedService.description;

    if (serviceImage) {
      serviceImage.innerHTML = `<i class="${this.getServiceIcon(
        this.selectedService.name,
      )}"></i>`;
    }
  }

  // Atualizar título do calendário
  updateCalendarTitle() {
    const titleElement = document.getElementById("currentMonthYear");
    if (titleElement && this.calendarCurrentMonth) {
      const month = this.calendarCurrentMonth.toLocaleDateString("pt-BR", {
        month: "long",
      });
      const year = this.calendarCurrentMonth.getFullYear();
      titleElement.textContent = `${
        month.charAt(0).toUpperCase() + month.slice(1)
      } ${year}`;
    }
  }

  // Gerar calendário
  generateCalendar() {
    const calendarGrid = document.getElementById("calendarGrid");
    if (!calendarGrid) return;

    if (!this.calendarCurrentMonth) {
      this.calendarCurrentMonth = new Date();
    }

    const currentMonth = this.calendarCurrentMonth.getMonth();
    const currentYear = this.calendarCurrentMonth.getFullYear();

    // Primeiro dia do mês
    const firstDay = new Date(currentYear, currentMonth, 1);
    // Último dia do mês
    const lastDay = new Date(currentYear, currentMonth + 1, 0);

    // Dia da semana do primeiro dia (0 = domingo, 1 = segunda, etc.)
    const firstDayWeekday = firstDay.getDay();

    // Número total de dias no mês
    const totalDays = lastDay.getDate();

    // Número de células necessárias (sempre 42 para 6 semanas)
    const totalCells = 42;

    let calendarHTML = "";

    // Preencher células vazias do início (dias do mês anterior)
    for (let i = 0; i < firstDayWeekday; i++) {
      const prevMonthLastDay = new Date(currentYear, currentMonth, 0).getDate();
      const dayNumber = prevMonthLastDay - firstDayWeekday + i + 1;
      calendarHTML += `<div class="calendar-day other-month">${dayNumber}</div>`;
    }

    // Preencher dias do mês atual
    for (let day = 1; day <= totalDays; day++) {
      const dateString = `${currentYear}-${String(currentMonth + 1).padStart(
        2,
        "0",
      )}-${String(day).padStart(2, "0")}`;
      const dateObj = new Date(currentYear, currentMonth, day);
      const isToday = this.isToday(dateObj);
      const isSelected =
        this.selectedDate &&
        this.selectedDate.toISOString().split("T")[0] === dateString;

      // Verificar se a data é passada
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const isPast = dateObj < today;

      // Verificar se é domingo ou segunda (salão fechado)
      const dayOfWeek = dateObj.getDay();
      const isSunday = dayOfWeek === 0;
      const isMonday = dayOfWeek === 1;
      const isClosed = isSunday || isMonday;

      // Verificar se há horários disponíveis para este dia
      let hasAvailableSlots = false;
      if (!isPast && !isClosed && this.selectedService) {
        const slots = this.generateAvailableTimeSlots(dateObj);
        hasAvailableSlots = slots.length > 0;
      }

      let dayClass = "calendar-day";
      if (isToday) dayClass += " today";
      if (isSelected) dayClass += " selected";
      if (isPast) dayClass += " disabled";
      if (isClosed) dayClass += " closed"; // Domingo ou segunda - salão fechado
      if (!isPast && !isClosed && !hasAvailableSlots)
        dayClass += " unavailable";

      const onclick =
        isPast || isClosed || !hasAvailableSlots
          ? ""
          : `onclick="clinica.selectCalendarDate('${dateString}')"`;

      let titleText = "";
      if (isPast) titleText = "Data passada";
      else if (isClosed)
        titleText = isSunday
          ? "Domingo - Salão fechado"
          : "Segunda-feira - Salão fechado";
      else if (!hasAvailableSlots) titleText = "Data indisponível";
      else titleText = "Clique para selecionar";

      calendarHTML += `
        <div class="${dayClass}" ${onclick} ${
        titleText ? `title="${titleText}"` : ""
      }>
          ${day}
        </div>
      `;
    }

    // Preencher células vazias do final (dias do próximo mês)
    const remainingCells = totalCells - firstDayWeekday - totalDays;
    for (let i = 1; i <= remainingCells; i++) {
      calendarHTML += `<div class="calendar-day other-month">${i}</div>`;
    }

    calendarGrid.innerHTML = calendarHTML;
  }

  // Verificar se é hoje
  isToday(date) {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  }

  // Selecionar data do calendário
  selectCalendarDate(dateString) {
    this.selectedDate = this.parseLocalDate(dateString);

    // Atualizar visual do calendário
    this.updateCalendarSelection(dateString);

    // Mostrar seleção de horário
    this.showTimeSelection();
  }

  // Atualizar seleção no calendário
  updateCalendarSelection(selectedDateString) {
    const days = document.querySelectorAll(".calendar-day");

    days.forEach((day) => {
      day.classList.remove("selected");
      // Verificar se o onclick contém a data selecionada
      const onclick = day.getAttribute("onclick");
      if (onclick && onclick.includes(selectedDateString)) {
        day.classList.add("selected");
      }
    });
  }

  // Mostrar seleção de horário
  async showTimeSelection() {
    this.showSection("timeSelectionContent");

    // Forçar atualização dos dados antes de carregar horários
    await this.refreshAppointmentsData();

    // Carregar horários disponíveis
    const availableSlots = await this.getAvailableTimeSlotsForDate(
      this.selectedDate,
    );
    this.loadAvailableTimes(availableSlots);
  }

  // Mostrar seção específica
  showSection(sectionId) {
    const sections = [
      "dateSelectionContent",
      "timeSelectionContent",
      "personalDataContent",
    ];
    sections.forEach((id) => {
      const section = document.getElementById(id);
      if (section) {
        section.style.display = id === sectionId ? "block" : "none";
      }
    });
  }

  // Sistema de notificações personalizado
  showNotification(message, type = "info", title = null, duration = 5000) {
    // Remover notificações existentes
    const existingNotifications = document.querySelectorAll(
      ".custom-notification",
    );
    existingNotifications.forEach((notification) => {
      notification.remove();
    });

    // Criar notificação
    const notification = document.createElement("div");
    notification.className = `custom-notification ${type}`;

    // Definir título baseado no tipo
    if (!title) {
      switch (type) {
        case "success":
          title = "Sucesso!";
          break;
        case "error":
          title = "Erro!";
          break;
        case "warning":
          title = "Atenção!";
          break;
        case "info":
          title = "Informação";
          break;
      }
    }

    // Definir ícone baseado no tipo
    let icon = "ℹ️";
    switch (type) {
      case "success":
        icon = "✅";
        break;
      case "error":
        icon = "❌";
        break;
      case "warning":
        icon = "⚠️";
        break;
      case "info":
        icon = "ℹ️";
        break;
    }

    notification.innerHTML = `
      <div class="notification-header">
        <div style="display: flex; align-items: center;">
          <span class="notification-icon">${icon}</span>
          <h4 class="notification-title">${title}</h4>
        </div>
        <button class="notification-close" onclick="this.parentElement.parentElement.remove()">×</button>
      </div>
      <p class="notification-message">${message}</p>
    `;

    // Adicionar ao DOM
    document.body.appendChild(notification);

    // Animar entrada
    setTimeout(() => {
      notification.classList.add("show");
    }, 100);

    // Auto-remover após duração
    if (duration > 0) {
      setTimeout(() => {
        if (notification.parentElement) {
          notification.classList.remove("show");
          setTimeout(() => {
            if (notification.parentElement) {
              notification.remove();
            }
          }, 400);
        }
      }, duration);
    }

    return notification;
  }

  // Navegar para o mês anterior
  previousMonth() {
    if (!this.calendarCurrentMonth) {
      this.calendarCurrentMonth = new Date();
    }
    this.calendarCurrentMonth.setMonth(
      this.calendarCurrentMonth.getMonth() - 1,
    );
    this.updateCalendarTitle();
    this.generateCalendar();
    console.log("📅 Mês anterior");
  }

  // Navegar para o próximo mês
  nextMonth() {
    if (!this.calendarCurrentMonth) {
      this.calendarCurrentMonth = new Date();
    }
    this.calendarCurrentMonth.setMonth(
      this.calendarCurrentMonth.getMonth() + 1,
    );
    this.updateCalendarTitle();
    this.generateCalendar();
    console.log("📅 Próximo mês");
  }

  // Limpar cache de disponibilidade para forçar recálculo
  clearAvailabilityCache() {
    console.log("🧹 Limpando cache de disponibilidade...");

    // Forçar recarregamento dos dados da API
    this.appointments = null;

    // Limpar qualquer cache local se existir
    if (this.availabilityCache) {
      this.availabilityCache = {};
    }

    console.log("✅ Cache de disponibilidade limpo");
  }

  // Forçar atualização dos dados de agendamentos
  async refreshAppointmentsData() {
    console.log("🔄 Forçando atualização dos dados de agendamentos...");

    try {
      // Limpar dados em memória
      this.appointments = null;

      // Buscar dados frescos da API
      const freshAppointments = await this.getAppointments();
      this.appointments = freshAppointments;

      console.log(
        "✅ Dados de agendamentos atualizados:",
        freshAppointments.length,
        "agendamentos",
      );
    } catch (error) {
      console.error("❌ Erro ao atualizar dados de agendamentos:", error);
    }
  }

  // Configurar menu mobile
  setupMobileMenu() {
    try {
      console.log("📱 Configurando menu mobile...");

      // Verificar se os elementos existem
      const hamburger = document.querySelector(".hamburger-menu");
      const menu = document.querySelector(".mobile-menu");

      console.log("🔍 Elementos encontrados:", {
        hamburger: hamburger ? "✅" : "❌",
        menu: menu ? "✅" : "❌",
      });

      if (hamburger && menu) {
        // Adicionar evento de clique ao botão hambúrguer
        hamburger.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log("🍔 Clique no hambúrguer detectado!");
          this.toggleMobileMenu();
        });

        // Fechar menu ao clicar fora dele
        document.addEventListener("click", (e) => {
          if (
            e.target.classList.contains("mobile-menu") &&
            !e.target.closest(".mobile-menu-header") &&
            !e.target.closest(".mobile-menu-links")
          ) {
            this.closeMobileMenu();
          }
        });

        // Fechar menu ao pressionar ESC
        document.addEventListener("keydown", (e) => {
          if (e.key === "Escape") {
            this.closeMobileMenu();
          }
        });

        console.log("✅ Menu mobile configurado com sucesso!");
      } else {
        console.error("❌ Elementos do menu mobile não encontrados!");
      }
    } catch (error) {
      console.error("❌ Erro ao configurar menu mobile:", error);
    }
  }

  // Alternar menu mobile
  toggleMobileMenu() {
    try {
      console.log("🔍 Alternando menu mobile...");
      const hamburger = document.querySelector(".hamburger-menu");
      const menu = document.querySelector(".mobile-menu");

      if (hamburger && menu) {
        console.log("✅ Elementos encontrados:", { hamburger, menu });
        const isOpen = menu.classList.contains("active");
        console.log("📱 Estado atual do menu:", isOpen ? "aberto" : "fechado");

        if (isOpen) {
          this.closeMobileMenu();
        } else {
          this.openMobileMenu();
        }
      } else {
        console.error("❌ Elementos do menu mobile não encontrados");
        console.log("🔍 Hamburger:", hamburger);
        console.log("🔍 Menu:", menu);
      }
    } catch (error) {
      console.error("❌ Erro ao alternar menu mobile:", error);
    }
  }

  // Abrir menu mobile
  openMobileMenu() {
    try {
      const hamburger = document.querySelector(".hamburger-menu");
      const menu = document.querySelector(".mobile-menu");

      if (hamburger && menu) {
        console.log("🚀 Abrindo menu mobile...");

        // Adicionar classes ativas
        hamburger.classList.add("active");
        menu.classList.add("active");
        document.body.classList.add("menu-open");
        document.body.style.overflow = "hidden";

        // Forçar reflow para garantir que a transição funcione
        menu.offsetHeight;

        console.log("✅ Menu mobile aberto");
        console.log("📱 Classes do hamburger:", hamburger.classList.toString());
        console.log("📱 Classes do menu:", menu.classList.toString());
      } else {
        console.error("❌ Elementos não encontrados para abrir menu");
      }
    } catch (error) {
      console.error("❌ Erro ao abrir menu mobile:", error);
    }
  }

  // Fechar menu mobile
  closeMobileMenu() {
    try {
      const hamburger = document.querySelector(".hamburger-menu");
      const menu = document.querySelector(".mobile-menu");

      if (hamburger && menu) {
        console.log("🔒 Fechando menu mobile...");

        // Remover classes ativas
        hamburger.classList.remove("active");
        menu.classList.remove("active");
        document.body.classList.remove("menu-open");
        document.body.style.overflow = "";

        console.log("✅ Menu mobile fechado");
        console.log("📱 Classes do hamburger:", hamburger.classList.toString());
        console.log("📱 Classes do menu:", menu.classList.toString());
      } else {
        console.error("❌ Elementos não encontrados para fechar menu");
      }
    } catch (error) {
      console.error("❌ Erro ao fechar menu mobile:", error);
    }
  }

  // Mostrar serviços para agendamento (chamado pelo botão do menu mobile)
  showServicesForBooking() {
    try {
      console.log("📱 Mostrando serviços para agendamento...");

      // Fechar menu mobile
      this.closeMobileMenu();

      // Rolar para a seção de serviços
      const servicesSection = document.querySelector(".services-grid-section");
      if (servicesSection) {
        servicesSection.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });

        // Adicionar um destaque visual temporário
        servicesSection.style.transition = "all 0.3s ease";
        servicesSection.style.transform = "scale(1.02)";
        servicesSection.style.boxShadow = "0 20px 40px rgba(214, 158, 46, 0.3)";

        setTimeout(() => {
          servicesSection.style.transform = "scale(1)";
          servicesSection.style.boxShadow = "";
        }, 500);

        console.log("✅ Seção de serviços destacada!");
      } else {
        console.warn("⚠️ Seção de serviços não encontrada");
      }
    } catch (error) {
      console.error("❌ Erro ao mostrar serviços para agendamento:", error);
    }
  }

  // Modal de confirmação customizado
  showCustomConfirm(message, title = "Confirmar Ação", icon = "⚠️") {
    return new Promise((resolve) => {
      try {
        const modal = document.getElementById("customConfirmModal");
        const titleElement = document.getElementById("confirmTitle");
        const messageElement = document.getElementById("confirmMessage");
        const iconElement = document.querySelector(".confirm-icon");
        const cancelBtn = document.getElementById("confirmCancelBtn");
        const okBtn = document.getElementById("confirmOkBtn");

        if (
          !modal ||
          !titleElement ||
          !messageElement ||
          !iconElement ||
          !cancelBtn ||
          !okBtn
        ) {
          console.warn(
            "⚠️ Elementos do modal customizado não encontrados, usando confirm() padrão",
          );
          resolve(confirm(message));
          return;
        }

        // Configurar conteúdo do modal
        titleElement.textContent = title;
        messageElement.textContent = message;
        iconElement.textContent = icon;

        // Mostrar modal
        modal.classList.add("active");
        document.body.style.overflow = "hidden";

        // Função para fechar modal
        const closeModal = (result) => {
          modal.classList.remove("active");
          document.body.style.overflow = "";
          resolve(result);
        };

        // Event listeners para os botões
        const handleCancel = () => {
          closeModal(false);
        };

        const handleOk = () => {
          closeModal(true);
        };

        const handleEscape = (e) => {
          if (e.key === "Escape") {
            closeModal(false);
          }
        };

        const handleOverlay = (e) => {
          if (e.target === modal) {
            closeModal(false);
          }
        };

        // Adicionar event listeners
        cancelBtn.addEventListener("click", handleCancel, { once: true });
        okBtn.addEventListener("click", handleOk, { once: true });
        document.addEventListener("keydown", handleEscape, { once: true });
        modal.addEventListener("click", handleOverlay, { once: true });

        console.log("🎭 Modal de confirmação customizado exibido");
      } catch (error) {
        console.error("❌ Erro ao exibir modal customizado:", error);
        resolve(confirm(message));
      }
    });
  }

  // Inicializar animações de scroll
  initScrollAnimations() {
    try {
      console.log("🎬 Inicializando animações de scroll...");

      // Opções para o Intersection Observer
      const options = {
        threshold: 0.1,
        rootMargin: "0px 0px -50px 0px",
      };

      // Callback para quando um elemento entra na viewport
      const handleIntersection = (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("animate-in");
            observer.unobserve(entry.target); // Só anima uma vez
          }
        });
      };

      // Criar o observer
      const observer = new IntersectionObserver(handleIntersection, options);

      // Selecionar todos os elementos que devem ser animados
      const animatedElements = document.querySelectorAll(`
        .presentation-section,
        .salon-section,
        .portfolio-section,
        .services-grid-section,
        .booking-section
      `);

      // Adicionar classes iniciais e observar cada elemento
      animatedElements.forEach((element, index) => {
        element.classList.add("scroll-animate");
        element.style.animationDelay = `${index * 0.2}s`; // Delay escalonado
        observer.observe(element);
      });

      console.log("✅ Animações de scroll inicializadas!");
    } catch (error) {
      console.error("❌ Erro ao inicializar animações de scroll:", error);
    }
  }

  // Configura menu mobile (versão simplificada para compatibilidade)
  setupMobileMenu() {
    try {
      console.log("📱 Configurando menu mobile (versão simplificada)...");

      const hamburgerBtn = document.querySelector(".hamburger-menu");
      const mobileMenu = document.querySelector(".mobile-menu");
      const closeBtn = document.querySelector(".mobile-menu-close");

      console.log("🔍 Elementos encontrados:", {
        hamburgerBtn: hamburgerBtn ? "✅" : "❌",
        mobileMenu: mobileMenu ? "✅" : "❌",
        closeBtn: closeBtn ? "✅" : "❌",
      });

      if (hamburgerBtn) {
        // Remover eventos duplicados
        hamburgerBtn.removeEventListener("click", this.toggleMobileMenu);
        hamburgerBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          console.log(
            "🍔 Clique no hambúrguer detectado (versão simplificada)!",
          );
          this.toggleMobileMenu();
        });
        console.log("✅ Evento de clique adicionado ao hambúrguer");
      }

      if (closeBtn) {
        closeBtn.addEventListener("click", () => this.closeMobileMenu());
        console.log("✅ Evento de clique adicionado ao botão fechar");
      }

      // Fechar menu ao clicar fora
      if (mobileMenu) {
        mobileMenu.addEventListener("click", (e) => {
          if (e.target === mobileMenu) {
            this.closeMobileMenu();
          }
        });
        console.log("✅ Evento de clique fora adicionado ao menu");
      }

      console.log("✅ Menu mobile configurado (versão simplificada)!");
    } catch (error) {
      console.error("❌ Erro ao configurar menu mobile:", error);
    }
  }

  // Abrir/fechar menu mobile
  toggleMobileMenu() {
    try {
      console.log("🔍 Alternando menu mobile...");
      const hamburger = document.querySelector(".hamburger-menu");
      const menu = document.querySelector(".mobile-menu");

      console.log("🔍 Elementos encontrados em toggleMobileMenu:", {
        hamburger: hamburger ? "✅" : "❌",
        menu: menu ? "✅" : "❌",
      });

      if (hamburger && menu) {
        const isOpen = menu.classList.contains("active");
        console.log("📱 Estado atual do menu:", isOpen ? "aberto" : "fechado");

        if (isOpen) {
          this.closeMobileMenu();
        } else {
          this.openMobileMenu();
        }
      } else {
        console.error("❌ Elementos do menu mobile não encontrados");
        console.log("🔍 Hamburger:", hamburger);
        console.log("🔍 Menu:", menu);
      }
    } catch (error) {
      console.error("❌ Erro ao alternar menu mobile:", error);
    }
  }

  // Abrir menu mobile
  openMobileMenu() {
    try {
      const hamburger = document.querySelector(".hamburger-menu");
      const menu = document.querySelector(".mobile-menu");

      console.log("🔍 Elementos encontrados em openMobileMenu:", {
        hamburger: hamburger ? "✅" : "❌",
        menu: menu ? "✅" : "❌",
      });

      if (hamburger && menu) {
        console.log("🚀 Abrindo menu mobile...");

        // Adicionar classes ativas
        hamburger.classList.add("active");
        menu.classList.add("active");
        document.body.classList.add("menu-open");
        document.body.style.overflow = "hidden";

        console.log("✅ Menu mobile aberto");
        console.log("📱 Classes do hamburger:", hamburger.classList.toString());
        console.log("📱 Classes do menu:", menu.classList.toString());
      } else {
        console.error("❌ Elementos não encontrados para abrir menu");
      }
    } catch (error) {
      console.error("❌ Erro ao abrir menu mobile:", error);
    }
  }

  // Fechar menu mobile
  closeMobileMenu() {
    try {
      const hamburger = document.querySelector(".hamburger-menu");
      const menu = document.querySelector(".mobile-menu");

      console.log("🔍 Elementos encontrados em closeMobileMenu:", {
        hamburger: hamburger ? "✅" : "❌",
        menu: menu ? "✅" : "❌",
      });

      if (hamburger && menu) {
        console.log("🔒 Fechando menu mobile...");

        // Remover classes ativas
        hamburger.classList.remove("active");
        menu.classList.remove("active");
        document.body.classList.remove("menu-open");
        document.body.style.overflow = "";

        console.log("✅ Menu mobile fechado");
        console.log("📱 Classes do hamburger:", hamburger.classList.toString());
        console.log("📱 Classes do menu:", menu.classList.toString());
      } else {
        console.error("❌ Elementos não encontrados para fechar menu");
      }
    } catch (error) {
      console.error("❌ Erro ao fechar menu mobile:", error);
    }
  }

  // Configura atualização automática a cada 60 segundos
  setupAutoRefresh() {
    // Limpar intervalos anteriores
    if (this.autoRefreshInterval) {
      clearInterval(this.autoRefreshInterval);
      this.autoRefreshInterval = null;
    }

    // Flag para evitar múltiplas atualizações simultâneas
    if (this.isRefreshing) {
      console.log("⏸️ Atualização já em andamento, pulando...");
      return;
    }

    // Configurar novo intervalo (60 segundos ao invés de 15)
    this.autoRefreshInterval = setInterval(async () => {
      // Verificar se já está atualizando
      if (this.isRefreshing) {
        console.log("⏸️ Atualização já em andamento, pulando ciclo...");
        return;
      }

      // Verificar se está na página admin
      if (!window.location.pathname.includes("admin.html")) {
        console.log(
          "⏸️ Não está na página admin, parando atualização automática",
        );
        if (this.autoRefreshInterval) {
          clearInterval(this.autoRefreshInterval);
          this.autoRefreshInterval = null;
        }
        return;
      }

      try {
        this.isRefreshing = true;
        console.log("🔄 Atualizando dados automaticamente...");

        // Atualizar agendamentos apenas se necessário
        const appointments = await this.getAppointments(true);

        // Comparar apenas o número de agendamentos e IDs para detectar mudanças reais
        const currentCount = this.appointments.length;
        const newCount = appointments.length;
        const currentIds = this.appointments
          .map((a) => `${a.id}-${a.status}-${a.date}-${a.time}`)
          .sort()
          .join(",");
        const newIds = appointments
          .map((a) => `${a.id}-${a.status}-${a.date}-${a.time}`)
          .sort()
          .join(",");
        const hasChanges = currentCount !== newCount || currentIds !== newIds;

        if (hasChanges) {
          console.log(
            `📊 Mudanças detectadas: ${currentCount} → ${newCount} agendamentos`,
          );
          this.appointments = appointments;

          // Se estiver na aba de agendamentos, atualizar a interface
          const appointmentsTab = document.getElementById("appointmentsTab");
          if (appointmentsTab && appointmentsTab.classList.contains("active")) {
            this.displayAdminAppointments(appointments);
          }

          // Atualizar estatísticas apenas se houver mudanças
          await this.updateStatistics();
        } else {
          console.log(
            "ℹ️ Nenhuma mudança detectada, pulando atualização da interface",
          );
        }

        // Atualizar finanças apenas se estiver na aba de finanças
        const financesTab = document.getElementById("financesTab");
        if (financesTab && financesTab.classList.contains("active")) {
          await this.loadFinancialData("today");
        }

        console.log("✅ Dados atualizados automaticamente");
      } catch (error) {
        console.warn("⚠️ Erro na atualização automática:", error);
      } finally {
        this.isRefreshing = false;
      }
    }, 60000); // 60 segundos (1 minuto) ao invés de 15 segundos

    console.log("⏰ Atualização automática configurada (60s)");
  }

  // Limpar todos os intervalos e listeners
  cleanup() {
    // Limpar intervalos
    if (this.autoRefreshInterval) {
      clearInterval(this.autoRefreshInterval);
      this.autoRefreshInterval = null;
    }
    if (this.carouselAutoPlayInterval) {
      clearInterval(this.carouselAutoPlayInterval);
      this.carouselAutoPlayInterval = null;
    }
    if (this.carouselHealthInterval) {
      clearInterval(this.carouselHealthInterval);
      this.carouselHealthInterval = null;
    }

    this.isRefreshing = false;
    this.isAutoPlaying = false;

    console.log("🧹 Limpeza de recursos concluída");
  }
}

// Inicializa o sistema quando o DOM estiver pronto
document.addEventListener("DOMContentLoaded", () => {
  console.log("🌐 DOM carregado, inicializando NailStudioAgendaApp...");

  // Limpeza completa ao sair da página
  window.addEventListener("beforeunload", () => {
    if (window.clinica && typeof window.clinica.cleanup === "function") {
      window.clinica.cleanup();
    }
  });

  // Parar atualização quando a página perder o foco (opcional)
  document.addEventListener("visibilitychange", () => {
    if (window.clinica) {
      if (document.hidden) {
        // Página oculta - pode parar ou manter
        console.log("👁️ Página oculta");
      } else {
        // Página visível novamente - verificar se está na página admin
        if (window.location.pathname.includes("admin.html")) {
          console.log("👁️ Página admin visível novamente");
        }
      }
    }
  });

  // Aguardar CONFIG ser carregado
  if (typeof CONFIG !== "undefined") {
    console.log("✅ CONFIG carregado, inicializando sistema...");
    window.clinica = new NailStudioAgendaApp();

    // Verificar se o menu mobile foi configurado
    setTimeout(() => {
      console.log("🔍 Verificando configuração do menu mobile...");
      const hamburger = document.querySelector(".hamburger-menu");
      const menu = document.querySelector(".mobile-menu");
      console.log("📱 Status do menu mobile:", {
        hamburger: hamburger ? "✅" : "❌",
        menu: menu ? "✅" : "❌",
        hamburgerDisplay: hamburger
          ? getComputedStyle(hamburger).display
          : "N/A",
        menuDisplay: menu ? getComputedStyle(menu).display : "N/A",
      });
    }, 500);
  } else {
    console.error("❌ CONFIG não encontrado! Aguardando...");
    // Tentar novamente em 100ms
    setTimeout(() => {
      if (typeof CONFIG !== "undefined") {
        console.log("✅ CONFIG carregado na segunda tentativa!");
        window.clinica = new NailStudioAgendaApp();
      } else {
        console.error("❌ CONFIG ainda não carregado após timeout!");
        alert("Erro: Configuração não carregada! Recarregue a página.");
      }
    }, 100);
  }
});

console.log("✅ Script carregado com sucesso!");

// Funções globais para o calendário (chamadas pelo HTML)
function previousMonth() {
  if (window.clinica) {
    window.clinica.previousMonth();
  }
}

function nextMonth() {
  if (window.clinica) {
    window.clinica.nextMonth();
  }
}

function closeBookingModal() {
  if (window.clinica) {
    window.clinica.closeModal();
  }
}
