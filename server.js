const express = require("express");
const cors = require("cors");
const path = require("path");
const helmet = require("helmet");
const compression = require("compression");
const morgan = require("morgan");
require("dotenv").config();

const app = express();
const port = parseInt(process.env.PORT, 10) || 3000;

// Middleware de segurança
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  }),
);
app.use(compression());
app.use(morgan("combined"));

// Configurações de CORS para produção
app.use(
  cors({
    origin:
      process.env.NODE_ENV === "production"
        ? [process.env.FRONTEND_URL, process.env.DOMAIN_URL]
        : ["http://localhost:3000", "http://127.0.0.1:3000"],
    credentials: true,
    optionsSuccessStatus: 200,
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  }),
);

// Middleware para parsing de JSON e URL
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Configuração de headers para cache e mobile
app.use((req, res, next) => {
  res.header("X-Mobile-Optimized", "true");
  res.header("Cache-Control", "no-cache, no-store, must-revalidate");
  res.header("Pragma", "no-cache");
  res.header("Expires", "0");
  res.header("Connection", "keep-alive");

  // Forçar atualização de arquivos estáticos (cache busting agressivo)
  if (req.path.match(/\.(js|css|html)$/)) {
    res.header(
      "Cache-Control",
      "no-cache, no-store, must-revalidate, max-age=0, private",
    );
    res.header("Pragma", "no-cache");
    res.header("Expires", "0");
    res.header("Last-Modified", new Date().toUTCString());
    res.header("ETag", `"${Date.now()}-${Math.random()}"`);
    res.header("X-Content-Type-Options", "nosniff");
  }

  next();
});

// Importar rotas
const appointmentRoutes = require("./routes/appointments");
const serviceRoutes = require("./routes/services");
const clientRoutes = require("./routes/clients");
const adminRoutes = require("./routes/admin");
const blockedPeriodsRoutes = require("./routes/blocked-periods");

// Inicializar banco de dados (SQLite local, PostgreSQL produção)
const {
  initDatabase,
  testConnection,
  usePostgreSQL,
} = require("./config/database-production");

// Usar rotas da API
app.use("/api/appointments", appointmentRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/clients", clientRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/blocked-periods", blockedPeriodsRoutes);

// Rotas de teste e status
app.get("/api/test", (req, res) => {
  res.json({
    status: "success",
    message: "API funcionando perfeitamente!",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development",
    platform: "Node.js",
    mobile_optimized: true,
    cors_enabled: true,
    user_agent: req.headers["user-agent"] || "Unknown",
    origin: req.headers.origin || "Unknown",
  });
});

// Health check melhorado para Railway
app.get("/api/health", async (req, res) => {
  try {
    // Verificar conexão com banco de dados
    const dbConnected = await testConnection();

    res.status(200).json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      platform: "Node.js",
      database: dbConnected
        ? usePostgreSQL
          ? "PostgreSQL connected"
          : "SQLite connected"
        : "Database disconnected",
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    });
  } catch (error) {
    // Mesmo com erro no banco, retornar status 200 para não quebrar o health check
    res.status(200).json({
      status: "degraded",
      timestamp: new Date().toISOString(),
      platform: "Node.js",
      database: "Database error",
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      warning: "Database connection issue detected",
    });
  }
});

app.get("/api", (req, res) => {
  res.json({
    message: "Nail Studio Agenda API",
    status: "online",
    version: "2.0.0",
    platform: "Node.js",
    database: "PostgreSQL",
    deployment: process.env.NODE_ENV || "development",
    mobile_support: "enabled",
    cors: "enabled",
  });
});

// Endpoint para inicializar banco manualmente
app.get("/api/init-db", async (req, res) => {
  try {
    console.log("🔧 Inicializando banco de dados manualmente...");
    const { initDatabase } = require("./config/database-production");
    await initDatabase();
    console.log("✅ Banco inicializado com sucesso!");
    res.json({
      status: "success",
      message: "Banco de dados inicializado com sucesso!",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("❌ Erro ao inicializar banco:", error);
    res.status(500).json({
      status: "error",
      message: "Erro ao inicializar banco",
      error: error.message,
    });
  }
});

// Endpoint para corrigir constraint e criar índice parcial
app.get("/api/fix-constraint", async (req, res) => {
  try {
    console.log("🔧 Corrigindo constraint e criando índice parcial...");
    const { query } = require("./config/database-production");
    const { Pool } = require("pg");

    const pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });

    const client = await pool.connect();

    try {
      // Remover constraint antiga
      try {
        await client.query(
          `ALTER TABLE appointments DROP CONSTRAINT IF EXISTS unique_appointment`,
        );
        console.log("✅ Constraint unique_appointment removida");
      } catch (e) {
        console.log("ℹ️ Constraint não existe ou já foi removida");
      }

      // Remover índice antigo se existir
      try {
        await client.query(`DROP INDEX IF EXISTS unique_appointment`);
        console.log("✅ Índice unique_appointment removido");
      } catch (e) {
        console.log("ℹ️ Índice não existe");
      }

      // Remover índice parcial antigo se existir (para recriar)
      try {
        await client.query(`DROP INDEX IF EXISTS unique_confirmed_appointment`);
        console.log("✅ Índice parcial antigo removido");
      } catch (e) {
        console.log("ℹ️ Índice parcial não existe");
      }

      // Criar índice único parcial
      await client.query(`
        CREATE UNIQUE INDEX unique_confirmed_appointment 
        ON appointments (date, time) 
        WHERE LOWER(TRIM(COALESCE(status, ''))) IN ('confirmed', 'confirmado')
      `);
      console.log("✅ Índice único parcial criado com sucesso!");

      res.json({
        status: "success",
        message: "Constraint removida e índice parcial criado com sucesso!",
        timestamp: new Date().toISOString(),
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("❌ Erro ao corrigir constraint:", error);
    res.status(500).json({
      status: "error",
      message: "Erro ao corrigir constraint",
      error: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
});

// Servir arquivos estáticos com cache desabilitado
app.use(
  express.static(path.join(__dirname, "."), {
    maxAge: 0, // Sem cache
    etag: false, // Desabilitar ETag
    lastModified: false, // Desabilitar Last-Modified
  }),
);

// Rota principal para index.html
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Rota para admin.html
app.get("/admin.html", (req, res) => {
  res.sendFile(path.join(__dirname, "admin.html"));
});

// Middleware de tratamento de erros
app.use((err, req, res, next) => {
  console.error("❌ Erro no servidor:", err);
  res.status(500).json({
    error: "Erro interno do servidor",
    message:
      process.env.NODE_ENV === "development" ? err.message : "Algo deu errado",
    timestamp: new Date().toISOString(),
  });
});

// Middleware para rotas não encontradas
app.use("*", (req, res) => {
  res.status(404).json({
    error: "Rota não encontrada",
    path: req.originalUrl,
    timestamp: new Date().toISOString(),
  });
});

// DEBUG: Verificar código antes de inicializar
console.log("=".repeat(60));
console.log("🔍 DEBUG SERVER - Verificação de Código");
console.log("=".repeat(60));
console.log("📦 Versão:", require("./package.json").version);
console.log("📅 Data/Hora:", new Date().toISOString());
console.log("🔧 NODE_ENV:", process.env.NODE_ENV);
console.log("💾 DATABASE_URL exists:", !!process.env.DATABASE_URL);
const fs = require("fs");
try {
  const dbContent = fs.readFileSync("./config/database-production.js", "utf8");
  if (
    dbContent.includes("usePostgreSQL") ||
    dbContent.includes("useSQLiteFallback")
  ) {
    console.log("✅ Config de banco carregada (PostgreSQL ou fallback SQLite)");
  } else {
    console.log("❌ CÓDIGO ANTIGO DETECTADO!");
    console.log("Primeiras 500 chars do arquivo:");
    console.log(dbContent.substring(0, 500));
  }
} catch (error) {
  console.error("❌ Erro ao ler database-production.js:", error.message);
}
console.log("=".repeat(60));

// Inicializar banco e só então aceitar requisições (evita "não foi possível salvar")
async function startServer() {
  try {
    await initDatabase();
  } catch (error) {
    console.error("❌ Erro ao inicializar banco de dados:", error.message);
    // Continua mesmo assim para não travar o servidor
  }

  function tryListen(p) {
    const listenPort = Number(p);
    const server = app.listen(listenPort, "0.0.0.0", () => {
      console.log(`Servidor rodando na porta ${listenPort}`);
      console.log(`🌍 Acesse: http://localhost:${listenPort}`);
      console.log(`🌍 Ambiente: ${process.env.NODE_ENV || "development"}`);
      console.log(`📱 Mobile optimized: ✅`);
      console.log(`🛡️ CORS enabled: ✅`);
      console.log(
        `💾 Database: ${process.env.DATABASE_URL ? "PostgreSQL" : "SQLite"}`,
      );
    });
    server.on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        const nextPort = listenPort + 1;
        console.warn(`⚠️ Porta ${listenPort} em uso. Usando porta ${nextPort}...`);
        server.close(() => tryListen(nextPort));
      } else {
        throw err;
      }
    });
  }
  tryListen(port);
}
startServer();
