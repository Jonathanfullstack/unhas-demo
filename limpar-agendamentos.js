/**
 * Zera agendamentos e clientes no banco (SQLite local ou PostgreSQL).
 * Não remove serviços (catálogo).
 * Opcionalmente limpa blocked_periods se a tabela existir.
 *
 * Uso: npm run limpar-agendamentos
 */

require("dotenv").config();
const { query } = require("./config/database-production");

async function tableCount(tableName) {
  try {
    const r = await query(`SELECT COUNT(*) as total FROM ${tableName}`);
    const row = r.rows && r.rows[0];
    return row ? parseInt(String(row.total), 10) : 0;
  } catch {
    return null;
  }
}

async function safeDeleteAll(tableName) {
  try {
    await query(`DELETE FROM ${tableName}`);
    return true;
  } catch (err) {
    console.warn(`⚠️ Não foi possível limpar "${tableName}":`, err.message);
    return false;
  }
}

async function limparAgendamentosEClientes() {
  try {
    console.log("🗑️  Zerando agendamentos e clientes...");
    console.log("⚠️  Esta ação é irreversível.\n");

    const aptBefore = await tableCount("appointments");
    const cliBefore = await tableCount("clients");
    const blkBefore = await tableCount("blocked_periods");

    if (aptBefore !== null) {
      console.log(`📊 Agendamentos: ${aptBefore}`);
    }
    if (cliBefore !== null) {
      console.log(`📊 Clientes: ${cliBefore}`);
    }
    if (blkBefore !== null) {
      console.log(`📊 Bloqueios de agenda: ${blkBefore}`);
    }

    await safeDeleteAll("appointments");
    console.log("✅ Tabela appointments limpa.");

    await safeDeleteAll("clients");
    console.log("✅ Tabela clients limpa.");

    if (blkBefore !== null) {
      await safeDeleteAll("blocked_periods");
      console.log("✅ Tabela blocked_periods limpa.");
    }

    const aptAfter = await tableCount("appointments");
    const cliAfter = await tableCount("clients");

    console.log("\n📊 Após a limpeza:");
    console.log(
      `   Agendamentos: ${aptAfter === null ? "?" : aptAfter} | Clientes: ${cliAfter === null ? "?" : cliAfter}`,
    );
    console.log(
      "\nℹ️  Cache no navegador (localStorage): recarregue o painel ou limpe os dados do site se ainda vir listas antigas.",
    );
    console.log("✅ Concluído.\n");

    process.exit(0);
  } catch (error) {
    console.error("❌ Erro:", error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

limparAgendamentosEClientes();
