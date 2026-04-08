const express = require("express");
const router = express.Router();
const {
  findMany,
  findOne,
  insert,
  update,
  query,
} = require("../config/database-production");

// GET /api/clients - Buscar todos os clientes
router.get("/", async (req, res) => {
  try {
    console.log("👥 Buscando todos os clientes...");

    const clients = await findMany(
      "clients",
      {},
      "appointment_count DESC, created_at DESC"
    );

    console.log(`✅ ${clients.length} clientes encontrados`);
    res.json(clients);
  } catch (error) {
    console.error("❌ Erro ao buscar clientes:", error);
    res.status(500).json({
      error: "Erro ao carregar clientes",
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// GET /api/clients/:phone - Buscar cliente por telefone (para login)
router.get("/phone/:phone", async (req, res) => {
  try {
    const { phone } = req.params;
    console.log(`🔍 Buscando cliente com telefone: ${phone}`);

    const client = await findOne("clients", { phone });

    if (!client) {
      return res.status(404).json({
        error: "Cliente não encontrado",
        phone: phone,
        suggestion: "Faça um agendamento para criar sua conta automaticamente",
        timestamp: new Date().toISOString(),
      });
    }

    // Buscar agendamentos do cliente
    const appointments = await findMany(
      "appointments",
      { phone },
      "date DESC, time DESC"
    );

    console.log(
      `✅ Cliente encontrado: ${client.name} (${appointments.length} agendamentos)`
    );

    res.json({
      ...client,
      appointments: appointments,
    });
  } catch (error) {
    console.error("❌ Erro ao buscar cliente:", error);
    res.status(500).json({
      error: "Erro ao carregar dados do cliente",
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// POST /api/clients - Criar ou atualizar cliente
router.post("/", async (req, res) => {
  try {
    const clientData = req.body;
    console.log("📱 Processando cliente:", clientData.name);

    // Validar dados obrigatórios
    if (!clientData.name || !clientData.phone) {
      return res.status(400).json({
        error: "Nome e telefone são obrigatórios",
        mobile_friendly: true,
      });
    }

    // Verificar se cliente já existe
    const existingClient = await findOne("clients", {
      phone: clientData.phone,
    });

    let clientId;

    if (existingClient) {
      // Atualizar cliente existente
      const updatedClient = await update(
        "clients",
        {
          name: clientData.name,
          last_appointment:
            clientData.lastAppointment || existingClient.last_appointment,
          last_service: clientData.lastService || existingClient.last_service,
          appointment_count: existingClient.appointment_count + 1,
        },
        { phone: clientData.phone }
      );

      clientId = updatedClient.id;
      console.log(`📱 Cliente atualizado: ${clientData.name}`);
    } else {
      // Criar novo cliente
      const newClient = await insert("clients", {
        name: clientData.name,
        phone: clientData.phone,
        appointment_count: 1,
        first_appointment:
          clientData.firstAppointment || new Date().toISOString().split("T")[0],
        last_appointment:
          clientData.lastAppointment || new Date().toISOString().split("T")[0],
        last_service: clientData.lastService || "",
      });

      clientId = newClient.id;
      console.log(`📱 Novo cliente criado: ${clientData.name}`);
    }

    res.json({
      success: true,
      message: "Cliente processado com sucesso!",
      client_id: clientId,
    });
  } catch (error) {
    console.error("❌ Erro ao processar cliente:", error);
    res.status(500).json({
      error: "Erro interno - tente novamente",
      mobile_friendly: true,
      details: error.message,
    });
  }
});

// GET /api/clients/stats - Estatísticas dos clientes
router.get("/stats", async (req, res) => {
  try {
    console.log("📊 Gerando estatísticas dos clientes...");

    // Total de clientes
    const totalResult = await query("SELECT COUNT(*) as total FROM clients");
    const totalClients = parseInt(totalResult.rows[0].total);

    // Clientes com mais agendamentos (top 10)
    const topClients = await findMany(
      "clients",
      {},
      "appointment_count DESC",
      10
    );

    // Novos clientes este mês
    const currentMonth = new Date().toISOString().substring(0, 7); // YYYY-MM
    const newClientsResult = await query(
      "SELECT COUNT(*) as count FROM clients WHERE created_at >= $1",
      [`${currentMonth}-01`]
    );
    const newClientsMonth = parseInt(newClientsResult.rows[0].count);

    console.log(
      `✅ Estatísticas: ${totalClients} clientes total, ${newClientsMonth} novos este mês`
    );

    res.json({
      success: true,
      total_clients: totalClients,
      new_clients_month: newClientsMonth,
      top_clients: topClients,
    });
  } catch (error) {
    console.error("❌ Erro ao gerar estatísticas:", error);
    res.status(500).json({
      error: "Erro ao carregar estatísticas",
      details: error.message,
    });
  }
});

module.exports = router;
