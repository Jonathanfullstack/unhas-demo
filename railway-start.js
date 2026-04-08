// Script de inicialização para Railway
const { initDatabase } = require("./config/database-production");

async function startApp() {
  try {
    console.log("🚂 Iniciando aplicação no Railway...");

    // Aguardar um pouco para o banco estar pronto
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Inicializar banco de dados
    console.log("🔧 Inicializando banco de dados...");
    await initDatabase();
    console.log("✅ Banco de dados inicializado!");

    // Iniciar servidor
    console.log("🚀 Iniciando servidor...");
    require("./server.js");
  } catch (error) {
    console.error("❌ Erro ao iniciar aplicação:", error);
    process.exit(1);
  }
}

startApp();
