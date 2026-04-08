// Script de debug para verificar o que o Railway está usando
console.log("=".repeat(60));
console.log("🔍 DEBUG RAILWAY - Verificação de Código");
console.log("=".repeat(60));
console.log("📦 Versão do package.json:", require("./package.json").version);
console.log("📅 Data/Hora:", new Date().toISOString());
console.log("🔧 NODE_ENV:", process.env.NODE_ENV);
console.log("💾 DATABASE_URL exists:", !!process.env.DATABASE_URL);
console.log("📝 DATABASE_URL value:", process.env.DATABASE_URL ? "CONFIGURADA" : "NÃO CONFIGURADA");

// Verificar código do database-production
try {
  const dbConfig = require("./config/database-production.js");
  console.log("✅ database-production.js carregado");
} catch (error) {
  console.error("❌ Erro ao carregar database-production.js:", error.message);
}

// Verificar se usePostgreSQL está correto
const fs = require("fs");
const dbContent = fs.readFileSync("./config/database-production.js", "utf8");
if (dbContent.includes("const usePostgreSQL = true")) {
  console.log("✅ Código correto: usePostgreSQL = true");
} else if (dbContent.includes("const usePostgreSQL = false")) {
  console.log("❌ CÓDIGO ANTIGO: usePostgreSQL = false");
} else if (dbContent.includes("usePostgreSQL = !!process.env.DATABASE_URL")) {
  console.log("❌ CÓDIGO ANTIGO: usePostgreSQL depende de DATABASE_URL");
} else {
  console.log("⚠️ Código não encontrado ou diferente");
}

console.log("=".repeat(60));

