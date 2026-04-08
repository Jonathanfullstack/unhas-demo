const { testConnection, initDatabase } = require("./config/database");

async function initializeDatabase() {
  console.log("🚀 Inicializando banco de dados PostgreSQL...");

  try {
    // Testar conexão
    console.log("🔗 Testando conexão...");
    const connected = await testConnection();

    if (!connected) {
      console.error("❌ Falha na conexão com PostgreSQL");
      console.log("💡 Verifique se:");
      console.log("  - PostgreSQL está rodando");
      console.log("  - Credenciais no .env estão corretas");
      console.log("  - Banco de dados existe");
      process.exit(1);
    }

    // Inicializar tabelas e dados
    console.log("🔧 Criando tabelas e inserindo dados padrão...");
    await initDatabase();

    console.log("✅ Banco de dados inicializado com sucesso!");
    console.log("🎯 Sistema pronto para uso");

    process.exit(0);
  } catch (error) {
    console.error("❌ Erro ao inicializar banco de dados:", error);
    console.log("\n💡 Soluções possíveis:");
    console.log("  1. Verificar se PostgreSQL está instalado e rodando");
    console.log("  2. Criar o banco de dados manualmente:");
    console.log("     createdb clinica_estetica");
    console.log("  3. Verificar credenciais no arquivo .env");
    console.log("  4. Verificar firewall e permissões");

    process.exit(1);
  }
}

// Executar inicialização
initializeDatabase();
