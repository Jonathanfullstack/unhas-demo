/**
 * Script para importar agendamentos de Janeiro/2026
 * 
 * Este script importa os agendamentos fornecidos, criando clientes e serviços
 * conforme necessário, e evitando duplicatas.
 */

const {
  findOne,
  findMany,
  insert,
  update,
  query,
} = require("./config/database-production");

// Dados dos agendamentos de Janeiro/2026
const appointmentsData = [
  // 07/01/2026
  { date: "2026-01-07", time: "14:00", client: "Sabrina", service: "Manutenção de Alongamento", status: "concluido" },
  { date: "2026-01-07", time: "16:00", client: "Joelma", service: "Manutenção de Blindagem", status: "concluido" },
  { date: "2026-01-07", time: "18:00", client: "Larissa", service: "Manutenção de Alongamento", status: "concluido" },
  
  // 08/01/2026
  { date: "2026-01-08", time: "07:00", client: "Flávia", service: "Manutenção de Alongamento", status: "confirmado" },
  { date: "2026-01-08", time: "11:00", client: "Ivete", service: "Manutenção de Alongamento", status: "confirmado" },
  { date: "2026-01-08", time: "14:00", client: "Neuza", service: "Manutenção de Blindagem", status: "confirmado" },
  
  // 09/01/2026
  { date: "2026-01-09", time: "14:00", client: "Desihe", service: "Manutenção de Alongamento", status: "confirmado" },
  { date: "2026-01-09", time: "16:00", client: "Michele", service: "Manutenção de Blindagem", status: "confirmado" },
  { date: "2026-01-09", time: "18:00", client: "Carla", service: "Manutenção de Alongamento", status: "confirmado" },
  
  // 10/01/2026
  { date: "2026-01-10", time: "09:00", client: "Jaqueline", service: "Manutenção de Blindagem", status: "confirmado" },
  { date: "2026-01-10", time: "11:00", client: "Neilma", service: "Manutenção de Blindagem", status: "confirmado" },
  { date: "2026-01-10", time: "14:00", client: "Fran", service: "Esmaltação em Gel", status: "confirmado" },
  
  // 13/01/2026
  { date: "2026-01-13", time: "11:00", client: "Laura", service: "Manutenção de Alongamento", status: "confirmado" },
  
  // 16/01/2026
  { date: "2026-01-16", time: "14:00", client: "Joana", service: "Manutenção de Alongamento", status: "confirmado" },
  
  // 20/01/2026
  { date: "2026-01-20", time: "18:00", client: "Sarah", service: "Manutenção de Alongamento", status: "confirmado" },
  
  // 22/01/2026
  { date: "2026-01-22", time: "18:00", client: "Camila", service: "Manutenção de Blindagem", status: "confirmado" },
  
  // 24/01/2026
  { date: "2026-01-24", time: "14:00", client: "Débora", service: "Manutenção de Alongamento", status: "confirmado" },
  
  // 31/01/2026
  { date: "2026-01-31", time: "14:00", client: "Juliana Volpi", service: "Manutenção de Blindagem", status: "confirmado" },
];

// Duração padrão dos serviços (em minutos)
const serviceDurations = {
  "Manutenção de Alongamento": 120,
  "Manutenção de Blindagem": 120,
  "Esmaltação em Gel": 120,
};

// Função para gerar telefone único baseado no nome do cliente
// Usa um hash simples para gerar um telefone fictício mas consistente
function generatePhoneFromName(name) {
  // Remove acentos e espaços, converte para minúsculas
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, "");
  
  // Gera um hash simples
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = ((hash << 5) - hash) + normalized.charCodeAt(i);
    hash = hash & hash; // Convert to 32bit integer
  }
  
  // Gera telefone no formato (19) 9XXXX-XXXX
  const phoneNumber = Math.abs(hash).toString().padStart(9, "0").substring(0, 9);
  return `5519999${phoneNumber.substring(0, 4)}${phoneNumber.substring(4)}`;
}

// Função para buscar ou criar serviço
async function getOrCreateService(serviceName) {
  try {
    // Buscar serviço existente
    const existingService = await findOne("services", { name: serviceName });
    
    if (existingService) {
      console.log(`✅ Serviço encontrado: ${serviceName} (ID: ${existingService.id})`);
      return existingService;
    }
    
    // Criar novo serviço se não existir
    const duration = serviceDurations[serviceName] || 120;
    const price = getServicePrice(serviceName);
    
    console.log(`📋 Criando novo serviço: ${serviceName}`);
    const newService = await insert("services", {
      name: serviceName,
      duration: duration,
      price: price,
      description: `${serviceName} - Duração: ${duration} minutos`,
    });
    
    console.log(`✅ Serviço criado: ${serviceName} (ID: ${newService.id})`);
    return newService;
  } catch (error) {
    console.error(`❌ Erro ao buscar/criar serviço ${serviceName}:`, error);
    throw error;
  }
}

// Função para obter preço do serviço
function getServicePrice(serviceName) {
  const prices = {
    "Manutenção de Alongamento": 110.0,
    "Manutenção de Blindagem": 90.0,
    "Esmaltação em Gel": 70.0,
  };
  return prices[serviceName] || 100.0;
}

// Função para buscar ou criar cliente
async function getOrCreateClient(clientName, phone) {
  try {
    // Buscar cliente existente por telefone
    const existingClient = await findOne("clients", { phone: phone });
    
    if (existingClient) {
      console.log(`✅ Cliente encontrado: ${clientName} (${phone})`);
      return existingClient;
    }
    
    // Criar novo cliente
    console.log(`👤 Criando novo cliente: ${clientName} (${phone})`);
    const newClient = await insert("clients", {
      name: clientName,
      phone: phone,
      appointment_count: 0, // Será atualizado quando o agendamento for criado
      first_appointment: null, // Será atualizado
      last_appointment: null,
      last_service: null,
    });
    
    console.log(`✅ Cliente criado: ${clientName} (ID: ${newClient.id})`);
    return newClient;
  } catch (error) {
    console.error(`❌ Erro ao buscar/criar cliente ${clientName}:`, error);
    throw error;
  }
}

// Função para verificar se agendamento já existe
async function appointmentExists(date, time) {
  try {
    const existing = await findOne("appointments", { date: date, time: time });
    return !!existing;
  } catch (error) {
    console.error(`❌ Erro ao verificar agendamento:`, error);
    return false;
  }
}

// Função principal de importação
async function importAppointments() {
  console.log("🚀 Iniciando importação de agendamentos de Janeiro/2026...\n");
  
  let imported = 0;
  let skipped = 0;
  let errors = 0;
  
  for (const appointmentData of appointmentsData) {
    try {
      const { date, time, client, service, status } = appointmentData;
      
      console.log(`\n📅 Processando: ${client} - ${date} ${time} - ${service}`);
      
      // Verificar se agendamento já existe
      const exists = await appointmentExists(date, time);
      if (exists) {
        console.log(`⏭️  Agendamento já existe, pulando...`);
        skipped++;
        continue;
      }
      
      // Buscar ou criar serviço
      const serviceRecord = await getOrCreateService(service);
      
      // Gerar telefone para o cliente
      const phone = generatePhoneFromName(client);
      
      // Buscar ou criar cliente
      const clientRecord = await getOrCreateClient(client, phone);
      
      // Criar agendamento
      const appointment = {
        service_id: serviceRecord.id,
        service_name: service,
        date: date,
        time: time,
        name: client,
        phone: phone,
        notes: "Importado de Janeiro/2026",
        status: status,
        duration: serviceDurations[service] || 120,
      };
      
      const createdAppointment = await insert("appointments", appointment);
      
      // Atualizar estatísticas do cliente
      const clientAppointments = await findMany("appointments", { phone: phone });
      const appointmentDates = clientAppointments
        .map(a => a.date)
        .sort();
      const firstAppointment = appointmentDates[0] || date;
      const lastAppointment = appointmentDates[appointmentDates.length - 1] || date;
      
      await update(
        "clients",
        {
          appointment_count: clientAppointments.length,
          first_appointment: firstAppointment,
          last_appointment: lastAppointment,
          last_service: service,
        },
        { phone: phone }
      );
      
      console.log(`✅ Agendamento criado com sucesso! (ID: ${createdAppointment.id})`);
      imported++;
      
    } catch (error) {
      console.error(`❌ Erro ao processar agendamento:`, error);
      errors++;
    }
  }
  
  console.log("\n" + "=".repeat(60));
  console.log("📊 RESUMO DA IMPORTAÇÃO");
  console.log("=".repeat(60));
  console.log(`✅ Importados: ${imported}`);
  console.log(`⏭️  Pulados (já existentes): ${skipped}`);
  console.log(`❌ Erros: ${errors}`);
  console.log(`📅 Total processado: ${appointmentsData.length}`);
  console.log("=".repeat(60));
  
  if (errors === 0) {
    console.log("\n🎉 Importação concluída com sucesso!");
  } else {
    console.log(`\n⚠️  Importação concluída com ${errors} erro(s).`);
  }
}

// Executar importação
if (require.main === module) {
  importAppointments()
    .then(() => {
      console.log("\n✅ Script finalizado.");
      process.exit(0);
    })
    .catch((error) => {
      console.error("\n❌ Erro fatal:", error);
      process.exit(1);
    });
}

module.exports = { importAppointments };

