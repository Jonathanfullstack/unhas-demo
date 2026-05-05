const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

console.log("🚀 Configurando Clínica Estética - Node.js");
console.log("=====================================\n");

// Verificar se package.json existe
if (!fs.existsSync("package.json")) {
  console.error("❌ package.json não encontrado!");
  console.log("Execute este script no diretório raiz do projeto.");
  process.exit(1);
}

// Verificar se node_modules existe
if (!fs.existsSync("node_modules")) {
  console.log("📦 Instalando dependências...");

  const npmInstall = spawn("npm", ["install"], { stdio: "inherit" });

  npmInstall.on("close", (code) => {
    if (code !== 0) {
      console.error("❌ Erro ao instalar dependências");
      process.exit(1);
    }

    console.log("✅ Dependências instaladas!\n");
    checkEnvironment();
  });
} else {
  console.log("✅ Dependências já instaladas\n");
  checkEnvironment();
}

function checkEnvironment() {
  console.log("🔧 Verificando configuração...");

  // Verificar se arquivo .env existe
  if (!fs.existsSync(".env")) {
    console.log("⚙️ Criando arquivo .env...");

    const envContent = `# Configurações do Servidor
NODE_ENV=development
PORT=3000

# Configurações do Banco de Dados PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=clinica_estetica
DB_USER=postgres
DB_PASSWORD=password

# Credenciais do Admin
ADMIN_USERNAME=admin
ADMIN_PASSWORD=123456
`;

    fs.writeFileSync(".env", envContent);
    console.log("✅ Arquivo .env criado!");
    console.log(
      "💡 Edite o arquivo .env com suas configurações de banco de dados\n"
    );
  } else {
    console.log("✅ Arquivo .env já existe\n");
  }

  showInstructions();
}

function showInstructions() {
  console.log("📋 PRÓXIMOS PASSOS:");
  console.log("===================\n");

  console.log("1. 🐘 Instalar PostgreSQL (se ainda não tiver):");
  console.log(
    "   Ubuntu/Debian: sudo apt install postgresql postgresql-contrib"
  );
  console.log("   Windows: https://www.postgresql.org/download/");
  console.log("   macOS: brew install postgresql\n");

  console.log("2. 🗃️ Criar banco de dados:");
  console.log("   sudo -u postgres psql");
  console.log("   CREATE DATABASE clinica_estetica;");
  console.log("   \\q\n");

  console.log("3. ⚙️ Configurar .env:");
  console.log("   Edite o arquivo .env com suas credenciais do PostgreSQL\n");

  console.log("4. 🔧 Inicializar banco de dados:");
  console.log("   node init-database.js\n");

  console.log("5. 🚀 Iniciar servidor:");
  console.log("   npm run dev (desenvolvimento)");
  console.log("   npm start (produção)\n");

  console.log("6. 🌐 Acessar aplicação:");
  console.log("   Frontend: http://localhost:3000");
  console.log("   Login admin: http://localhost:3000/admin.html");
  console.log("   Painel admin: http://localhost:3000/admin-dashboard.html");
  console.log("   API: http://localhost:3000/api\n");

  console.log("📚 Para mais informações, consulte README_NODEJS.md");
  console.log("\n✅ Setup concluído! Sistema pronto para uso.");
}
