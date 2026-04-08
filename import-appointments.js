/**
 * 📥 SCRIPT DE IMPORTAÇÃO DE AGENDAMENTOS
 *
 * Este script importa agendamentos de um arquivo JSON para o banco de dados
 *
 * Formato esperado do arquivo JSON:
 * [
 *   {
 *     "service_id": 1,
 *     "service_name": "Nome do Serviço",
 *     "date": "2025-01-15",
 *     "time": "09:00",
 *     "name": "Nome do Cliente",
 *     "phone": "11999999999",
 *     "notes": "Observações (opcional)",
 *     "status": "confirmado",
 *     "duration": 120
 *   },
 *   ...
 * ]
 */

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const {
  findOne,
  insert,
  query,
  usePostgreSQL,
} = require("./config/database-production");

// Caminho do arquivo de importação
const IMPORT_FILE = process.argv[2] || "agendamentos-janeiro.json";

// Normalizar horário para HH:MM (evita duplicatas quando DB usa formato diferente)
const normalizeTime = (time) => {
  if (!time || typeof time !== "string") return time;
  const trimmed = String(time).trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return trimmed;
  const h = String(parseInt(match[1], 10)).padStart(2, "0");
  const m = String(parseInt(match[2], 10)).padStart(2, "0");
  return `${h}:${m}`;
};

async function importAppointments() {
  console.log("📥 INICIANDO IMPORTAÇÃO DE AGENDAMENTOS");
  console.log("=".repeat(50));

  // Verificar se o arquivo existe
  const filePath = path.join(__dirname, IMPORT_FILE);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ Arquivo não encontrado: ${IMPORT_FILE}`);
    console.log("\n💡 Como usar:");
    console.log("   1. Crie um arquivo JSON com seus agendamentos");
    console.log("   2. Coloque na pasta do projeto");
    console.log(
      "   3. Execute: node import-appointments.js nome-do-arquivo.json"
    );
    console.log("\n📋 Formato do arquivo:");
    console.log(`   [
     {
       "service_id": 1,
       "service_name": "Alongamento de Fibra de Vidro",
       "date": "2025-01-15",
       "time": "09:00",
       "name": "Nome do Cliente",
       "phone": "11999999999",
       "notes": "",
       "status": "confirmado",
       "duration": 120
     }
   ]`);
    process.exit(1);
  }

  // Ler arquivo
  console.log(`📂 Lendo arquivo: ${IMPORT_FILE}`);
  let appointments;
  try {
    const fileContent = fs.readFileSync(filePath, "utf8");
    appointments = JSON.parse(fileContent);
  } catch (error) {
    console.error("❌ Erro ao ler arquivo:", error.message);
    process.exit(1);
  }

  if (!Array.isArray(appointments)) {
    console.error("❌ Arquivo deve conter um array de agendamentos");
    process.exit(1);
  }

  console.log(`✅ ${appointments.length} agendamentos encontrados no arquivo`);
  console.log("\n🔍 Validando dados...");

  // Validar e importar
  let imported = 0;
  let skipped = 0;
  let errors = 0;
  const errorsList = [];

  for (let i = 0; i < appointments.length; i++) {
    const apt = appointments[i];
    const index = i + 1;

    try {
      // Validar campos obrigatórios
      if (
        !apt.date ||
        !apt.time ||
        !apt.name ||
        !apt.phone ||
        !apt.service_name
      ) {
        errorsList.push({
          index,
          error: "Campos obrigatórios faltando",
          data: apt,
        });
        errors++;
        console.log(
          `❌ [${index}/${appointments.length}] Campos obrigatórios faltando`
        );
        continue;
      }

      const timeNorm = normalizeTime(apt.time);
      // Verificar se agendamento já existe (mesma data e horário; normalizado para evitar 14:00 vs 14:00:00)
      const existing = await query(
        usePostgreSQL
          ? "SELECT id FROM appointments WHERE date = $1 AND time = $2::time"
          : "SELECT id FROM appointments WHERE date = ? AND (time = ? OR time = ?)",
        usePostgreSQL
          ? [apt.date, timeNorm]
          : [apt.date, timeNorm, timeNorm + ":00"]
      );

      if (existing.rows && existing.rows.length > 0) {
        console.log(
          `⏭️  [${index}/${appointments.length}] Agendamento já existe: ${apt.date} ${apt.time} - ${apt.name}`
        );
        skipped++;
        continue;
      }

      // Preparar dados para inserção (horário normalizado para consistência no SQLite)
      const appointmentData = {
        service_id: apt.service_id || null,
        service_name: apt.service_name,
        date: apt.date,
        time: timeNorm,
        name: apt.name,
        phone: apt.phone.replace(/\D/g, ""), // Remover caracteres não numéricos
        notes: apt.notes || "",
        status: apt.status || "confirmado",
        duration: apt.duration || 120,
      };

      // Inserir agendamento
      await insert("appointments", appointmentData);

      // Sincronizar cliente
      const existingClient = await findOne("clients", {
        phone: appointmentData.phone,
      });

      if (existingClient) {
        // Atualizar cliente existente
        await query(
          usePostgreSQL
            ? `UPDATE clients SET 
                 name = $1, 
                 last_appointment = $2, 
                 last_service = $3,
                 appointment_count = appointment_count + 1,
                 updated_at = CURRENT_TIMESTAMP
               WHERE phone = $4`
            : `UPDATE clients SET 
                 name = ?, 
                 last_appointment = ?, 
                 last_service = ?,
                 appointment_count = appointment_count + 1,
                 updated_at = CURRENT_TIMESTAMP
               WHERE phone = ?`,
          [
            appointmentData.name,
            appointmentData.date,
            appointmentData.service_name,
            appointmentData.phone,
          ]
        );
      } else {
        // Criar novo cliente
        await insert("clients", {
          name: appointmentData.name,
          phone: appointmentData.phone,
          appointment_count: 1,
          first_appointment: appointmentData.date,
          last_appointment: appointmentData.date,
          last_service: appointmentData.service_name,
        });
      }

      imported++;
      console.log(
        `✅ [${index}/${appointments.length}] Importado: ${apt.date} ${apt.time} - ${apt.name}`
      );
    } catch (error) {
      errorsList.push({
        index,
        error: error.message,
        data: apt,
      });
      errors++;
      console.error(
        `❌ [${index}/${appointments.length}] Erro:`,
        error.message
      );
    }
  }

  // Resumo
  console.log("\n" + "=".repeat(50));
  console.log("📊 RESUMO DA IMPORTAÇÃO");
  console.log("=".repeat(50));
  console.log(`✅ Importados: ${imported}`);
  console.log(`⏭️  Pulados (já existem): ${skipped}`);
  console.log(`❌ Erros: ${errors}`);
  console.log(`📋 Total processado: ${appointments.length}`);

  if (errorsList.length > 0) {
    console.log("\n⚠️  ERROS DETALHADOS:");
    errorsList.forEach((item) => {
      console.log(`\n  [${item.index}] ${item.error}`);
      console.log(
        `     Data: ${item.data.date || "N/A"} ${item.data.time || "N/A"}`
      );
      console.log(`     Cliente: ${item.data.name || "N/A"}`);
    });
  }

  console.log("\n✅ Importação concluída!");
  console.log("=".repeat(50));
}

// Executar importação
importAppointments()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error("\n❌ Erro fatal durante importação:", error);
    process.exit(1);
  });
