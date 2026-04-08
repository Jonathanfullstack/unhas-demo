/**
 * 🔄 SCRIPT DE MIGRAÇÃO - SQLite para PostgreSQL
 * 
 * Este script migra os dados do SQLite para PostgreSQL
 * 
 * IMPORTANTE: 
 * 1. Execute o backup-database.js PRIMEIRO
 * 2. Configure as variáveis de ambiente do PostgreSQL
 * 3. Certifique-se de que o PostgreSQL está rodando
 */

require("dotenv").config();
const { Pool } = require("pg");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const DATABASE_PATH = path.join(__dirname, "clinica_node.db");

// Configuração PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
});

async function migrateData() {
  console.log("🔄 INICIANDO MIGRAÇÃO SQLite → PostgreSQL");
  console.log("=".repeat(50));

  // Verificar conexão PostgreSQL
  try {
    const client = await pool.connect();
    await client.query("SELECT NOW()");
    client.release();
    console.log("✅ Conectado ao PostgreSQL");
  } catch (error) {
    console.error("❌ Erro ao conectar no PostgreSQL:", error.message);
    console.log("\n💡 Verifique:");
    console.log("   - DATABASE_URL está configurada no .env");
    console.log("   - PostgreSQL está rodando");
    console.log("   - Credenciais estão corretas");
    process.exit(1);
  }

  // Verificar se SQLite existe
  if (!fs.existsSync(DATABASE_PATH)) {
    console.error("❌ Banco SQLite não encontrado:", DATABASE_PATH);
    process.exit(1);
  }

  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DATABASE_PATH, (err) => {
      if (err) {
        console.error("❌ Erro ao conectar no SQLite:", err);
        reject(err);
        return;
      }
      console.log("✅ Conectado ao SQLite:", DATABASE_PATH);
    });

    // Migrar Services
    db.all("SELECT * FROM services", [], async (err, services) => {
      if (err) {
        console.error("❌ Erro ao ler services:", err);
        reject(err);
        return;
      }

      console.log(`\n📋 Migrando ${services.length} serviços...`);
      const client = await pool.connect();

      try {
        for (const service of services) {
          // Verificar se já existe
          const exists = await client.query(
            "SELECT id FROM services WHERE id = $1",
            [service.id]
          );

          if (exists.rows.length === 0) {
            await client.query(
              `INSERT INTO services (id, name, duration, price, description, created_at, updated_at) 
               VALUES ($1, $2, $3, $4, $5, $6, $7)`,
              [
                service.id,
                service.name,
                service.duration,
                service.price,
                service.description || null,
                service.created_at || new Date().toISOString(),
                service.updated_at || new Date().toISOString(),
              ]
            );
            console.log(`   ✅ Serviço migrado: ${service.name}`);
          } else {
            console.log(`   ⏭️  Serviço já existe: ${service.name} (pulando)`);
          }
        }

        // Migrar Clients
        db.all("SELECT * FROM clients", [], async (err, clients) => {
          if (err) {
            console.error("❌ Erro ao ler clients:", err);
            client.release();
            reject(err);
            return;
          }

          console.log(`\n👥 Migrando ${clients.length} clientes...`);

          for (const clientData of clients) {
            const exists = await client.query(
              "SELECT id FROM clients WHERE phone = $1",
              [clientData.phone]
            );

            if (exists.rows.length === 0) {
              await client.query(
                `INSERT INTO clients (id, name, phone, appointment_count, first_appointment, last_appointment, last_service, created_at, updated_at) 
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
                [
                  clientData.id,
                  clientData.name,
                  clientData.phone,
                  clientData.appointment_count || 0,
                  clientData.first_appointment || null,
                  clientData.last_appointment || null,
                  clientData.last_service || null,
                  clientData.created_at || new Date().toISOString(),
                  clientData.updated_at || new Date().toISOString(),
                ]
              );
              console.log(`   ✅ Cliente migrado: ${clientData.name}`);
            } else {
              console.log(`   ⏭️  Cliente já existe: ${clientData.name} (pulando)`);
            }
          }

          // Migrar Appointments
          db.all("SELECT * FROM appointments", [], async (err, appointments) => {
            if (err) {
              console.error("❌ Erro ao ler appointments:", err);
              client.release();
              reject(err);
              return;
            }

            console.log(`\n📅 Migrando ${appointments.length} agendamentos...`);

            for (const apt of appointments) {
              const exists = await client.query(
                "SELECT id FROM appointments WHERE id = $1",
                [apt.id]
              );

              if (exists.rows.length === 0) {
                await client.query(
                  `INSERT INTO appointments (id, service_id, service_name, date, time, name, phone, notes, status, duration, created_at, updated_at) 
                   VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
                  [
                    apt.id,
                    apt.service_id || null,
                    apt.service_name,
                    apt.date,
                    apt.time,
                    apt.name,
                    apt.phone,
                    apt.notes || null,
                    apt.status || "confirmado",
                    apt.duration || 120,
                    apt.created_at || new Date().toISOString(),
                    apt.updated_at || new Date().toISOString(),
                  ]
                );
                console.log(`   ✅ Agendamento migrado: ${apt.name} - ${apt.date} ${apt.time}`);
              } else {
                console.log(`   ⏭️  Agendamento já existe: ID ${apt.id} (pulando)`);
              }
            }

            client.release();

            console.log("\n" + "=".repeat(50));
            console.log("✅ MIGRAÇÃO CONCLUÍDA COM SUCESSO!");
            console.log("=".repeat(50));
            console.log(`📊 Resumo:`);
            console.log(`   - Serviços: ${services.length}`);
            console.log(`   - Clientes: ${clients.length}`);
            console.log(`   - Agendamentos: ${appointments.length}`);
            console.log("\n💡 Próximos passos:");
            console.log("   1. Verifique os dados no PostgreSQL");
            console.log("   2. Teste o sistema em produção");
            console.log("   3. Mantenha o backup do SQLite por segurança");
            console.log("=".repeat(50));

            db.close();
            resolve();
          });
        });
      } catch (error) {
        client.release();
        console.error("❌ Erro durante migração:", error);
        reject(error);
      }
    });
  });
}

// Executar migração
migrateData()
  .then(() => {
    console.log("\n✅ Processo de migração finalizado!");
    pool.end();
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Erro durante migração:", error);
    pool.end();
    process.exit(1);
  });

