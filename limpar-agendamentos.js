/**
 * Script para limpar TODOS os agendamentos do banco de dados
 * ATENÇÃO: Esta ação é IRREVERSÍVEL!
 */

const { query } = require("./config/database-production");

async function limparAgendamentos() {
  try {
    console.log("🗑️ Iniciando limpeza de agendamentos...");
    console.log("⚠️ ATENÇÃO: Esta ação é IRREVERSÍVEL!");

    // Contar agendamentos antes
    const countBefore = await query("SELECT COUNT(*) as total FROM appointments");
    const totalBefore = parseInt(countBefore.rows[0].total);
    console.log(`📊 Agendamentos encontrados: ${totalBefore}`);

    if (totalBefore === 0) {
      console.log("✅ Nenhum agendamento para remover. Banco já está limpo.");
      return;
    }

    // Confirmar antes de deletar
    console.log(`⚠️ Você está prestes a deletar ${totalBefore} agendamentos!`);
    console.log("⚠️ Esta ação não pode ser desfeita!");
    
    // Deletar todos os agendamentos
    console.log("🗑️ Deletando agendamentos...");
    const result = await query("DELETE FROM appointments");
    
    console.log(`✅ ${totalBefore} agendamentos removidos com sucesso!`);
    
    // Verificar se foi limpo
    const countAfter = await query("SELECT COUNT(*) as total FROM appointments");
    const totalAfter = parseInt(countAfter.rows[0].total);
    console.log(`📊 Agendamentos restantes: ${totalAfter}`);
    
    if (totalAfter === 0) {
      console.log("✅ Banco de dados limpo com sucesso!");
    } else {
      console.warn(`⚠️ Ainda há ${totalAfter} agendamentos no banco.`);
    }

    process.exit(0);
  } catch (error) {
    console.error("❌ Erro ao limpar agendamentos:", error);
    console.error("❌ Stack trace:", error.stack);
    process.exit(1);
  }
}

// Executar
limparAgendamentos();

