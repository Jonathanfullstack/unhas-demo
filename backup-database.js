/**
 * 🔒 SCRIPT DE BACKUP - Clínica Estética
 * 
 * Este script faz backup completo do banco de dados SQLite
 * ANTES de fazer deploy para produção
 * 
 * IMPORTANTE: Execute este script ANTES de qualquer deploy!
 */

const sqlite3 = require("sqlite3").verbose();
const fs = require("fs");
const path = require("path");

const DATABASE_PATH = path.join(__dirname, "clinica_node.db");
const BACKUP_DIR = path.join(__dirname, "backups");
const BACKUP_FILE = path.join(
  BACKUP_DIR,
  `backup-${new Date().toISOString().replace(/:/g, "-").split(".")[0]}.json`
);

async function backupDatabase() {
  console.log("🔒 INICIANDO BACKUP DO BANCO DE DADOS");
  console.log("=".repeat(50));

  // Verificar se o banco existe
  if (!fs.existsSync(DATABASE_PATH)) {
    console.error("❌ Banco de dados não encontrado:", DATABASE_PATH);
    console.log("💡 Certifique-se de que o arquivo clinica_node.db existe");
    process.exit(1);
  }

  // Criar diretório de backups se não existir
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    console.log("📁 Diretório de backups criado:", BACKUP_DIR);
  }

  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DATABASE_PATH, (err) => {
      if (err) {
        console.error("❌ Erro ao conectar no banco:", err);
        reject(err);
        return;
      }

      console.log("✅ Conectado ao banco de dados:", DATABASE_PATH);
    });

    const backup = {
      timestamp: new Date().toISOString(),
      database: "clinica_node.db",
      version: "1.0.0",
      tables: {},
    };

    // Backup de Services
    db.all("SELECT * FROM services", [], (err, rows) => {
      if (err) {
        console.error("❌ Erro ao fazer backup de services:", err);
        reject(err);
        return;
      }
      backup.tables.services = rows;
      console.log(`✅ ${rows.length} serviços copiados`);

      // Backup de Clients
      db.all("SELECT * FROM clients", [], (err, rows) => {
        if (err) {
          console.error("❌ Erro ao fazer backup de clients:", err);
          reject(err);
          return;
        }
        backup.tables.clients = rows;
        console.log(`✅ ${rows.length} clientes copiados`);

        // Backup de Appointments
        db.all("SELECT * FROM appointments", [], (err, rows) => {
          if (err) {
            console.error("❌ Erro ao fazer backup de appointments:", err);
            reject(err);
            return;
          }
          backup.tables.appointments = rows;
          console.log(`✅ ${rows.length} agendamentos copiados`);

          // Salvar backup em arquivo JSON
          fs.writeFileSync(BACKUP_FILE, JSON.stringify(backup, null, 2), "utf8");

          console.log("\n" + "=".repeat(50));
          console.log("✅ BACKUP CONCLUÍDO COM SUCESSO!");
          console.log("=".repeat(50));
          console.log(`📁 Arquivo de backup: ${BACKUP_FILE}`);
          console.log(`📊 Resumo:`);
          console.log(`   - Serviços: ${backup.tables.services.length}`);
          console.log(`   - Clientes: ${backup.tables.clients.length}`);
          console.log(`   - Agendamentos: ${backup.tables.appointments.length}`);
          console.log("\n💡 IMPORTANTE:");
          console.log("   1. Guarde este arquivo em local seguro");
          console.log("   2. Faça uma cópia adicional (pendrive, nuvem, etc)");
          console.log("   3. Só depois disso, faça o deploy para produção");
          console.log("=".repeat(50));

          db.close((err) => {
            if (err) {
              console.error("⚠️ Erro ao fechar banco:", err);
            }
            resolve(backup);
          });
        });
      });
    });
  });
}

// Executar backup
backupDatabase()
  .then(() => {
    console.log("\n✅ Processo de backup finalizado!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Erro durante backup:", error);
    process.exit(1);
  });

