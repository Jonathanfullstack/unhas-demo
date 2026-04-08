const express = require("express");
const router = express.Router();
const { query } = require("../config/database-production");

// POST /api/admin/login - Login administrativo
router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    console.log(`🔐 Tentativa de login admin: ${username}`);

    // Verificar credenciais (em produção, usar hash de senha)
    const adminUsername = process.env.ADMIN_USERNAME || "izabella1";
    const adminPassword = process.env.ADMIN_PASSWORD || "1602";

    if (username === adminUsername && password === adminPassword) {
      console.log("✅ Login admin realizado com sucesso");
      res.json({
        success: true,
        message: "Login realizado com sucesso",
        timestamp: new Date().toISOString(),
      });
    } else {
      console.log("❌ Credenciais inválidas");
      res.status(401).json({
        success: false,
        message: "Credenciais inválidas",
      });
    }
  } catch (error) {
    console.error("❌ Erro no login admin:", error);
    res.status(500).json({
      error: "Erro interno",
      message: error.message,
    });
  }
});

// GET /api/admin/dashboard - Dados do dashboard
router.get("/dashboard", async (req, res) => {
  try {
    console.log("📊 Carregando dados do dashboard admin...");

    // Estatísticas gerais
    const stats = await Promise.all([
      query("SELECT COUNT(*) as total FROM appointments"),
      query("SELECT COUNT(*) as total FROM clients"),
      query("SELECT COUNT(*) as total FROM services"),
      query(`
         SELECT COUNT(*) as total FROM appointments 
         WHERE date = CURRENT_DATE AND status IN ('confirmado', 'confirmed', 'completed', 'concluído')
       `),
      query(`
        SELECT SUM(s.price) as revenue 
        FROM appointments a 
        JOIN services s ON a.service_id = s.id 
        WHERE a.status IN ('confirmado', 'completed', 'concluído')
      `),
    ]);

    const totalAppointments = parseInt(stats[0].rows[0].total);
    const totalClients = parseInt(stats[1].rows[0].total);
    const totalServices = parseInt(stats[2].rows[0].total);
    const todayAppointments = parseInt(stats[3].rows[0].total);
    const totalRevenue = parseFloat(stats[4].rows[0].revenue) || 0;

    // Agendamentos recentes
    const recentAppointments = await query(`
      SELECT a.*, s.price 
      FROM appointments a 
      LEFT JOIN services s ON a.service_id = s.id 
      ORDER BY a.created_at DESC 
      LIMIT 10
    `);

    // Agendamentos de hoje
    const todayAppointmentsList = await query(`
       SELECT a.*, s.price 
       FROM appointments a 
       LEFT JOIN services s ON a.service_id = s.id 
       WHERE a.date = CURRENT_DATE 
       ORDER BY a.time ASC
     `);

    console.log(
      `✅ Dashboard carregado: ${totalAppointments} agendamentos, ${totalClients} clientes`
    );

    res.json({
      success: true,
      stats: {
        total_appointments: totalAppointments,
        total_clients: totalClients,
        total_services: totalServices,
        today_appointments: todayAppointments,
        total_revenue: totalRevenue,
      },
      recent_appointments: recentAppointments.rows,
      today_appointments: todayAppointmentsList.rows,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("❌ Erro ao carregar dashboard:", error);
    res.status(500).json({
      error: "Erro ao carregar dashboard",
      message: error.message,
    });
  }
});

// GET /api/admin/finances - Dados financeiros
router.get("/finances", async (req, res) => {
  try {
    console.log("💰 Carregando dados financeiros...");

    // Receita total por agendamentos confirmados
    const financialData = await query(`
      SELECT 
        a.date,
        a.service_name,
        a.name as client_name,
        a.time,
        a.status,
        s.price,
        a.id as appointment_id
      FROM appointments a 
      LEFT JOIN services s ON a.service_id = s.id 
      WHERE a.status IN ('confirmado', 'confirmed', 'completed', 'concluído')
      ORDER BY a.date DESC, a.time DESC
    `);

    const appointments = financialData.rows;

    // Calcular totais
    const totalRevenue = appointments.reduce(
      (sum, apt) => sum + (parseFloat(apt.price) || 0),
      0
    );
    const totalAppointments = appointments.length;

    // Agrupar por data
    const dailyRevenue = {};
    appointments.forEach((apt) => {
      const date = apt.date;
      if (!dailyRevenue[date]) {
        dailyRevenue[date] = {
          date: date,
          revenue: 0,
          appointments: 0,
          services: [],
        };
      }

      dailyRevenue[date].revenue += parseFloat(apt.price) || 0;
      dailyRevenue[date].appointments += 1;
      dailyRevenue[date].services.push({
        id: apt.appointment_id,
        serviceName: apt.service_name,
        time: apt.time,
        name: apt.client_name,
        price: parseFloat(apt.price) || 0,
        status: apt.status,
      });
    });

    // Converter para array e ordenar
    const dailyRevenueArray = Object.values(dailyRevenue).sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );

    console.log(
      `✅ Dados financeiros: R$ ${totalRevenue.toFixed(
        2
      )} em ${totalAppointments} agendamentos`
    );

    res.json({
      success: true,
      total_revenue: totalRevenue,
      total_appointments: totalAppointments,
      daily_revenue: dailyRevenueArray,
      appointments: appointments,
    });
  } catch (error) {
    console.error("❌ Erro ao carregar dados financeiros:", error);
    res.status(500).json({
      error: "Erro ao carregar dados financeiros",
      details: error.message,
    });
  }
});

// POST /api/admin/limpar-agendamentos - Limpar TODOS os agendamentos (PROTEGIDO)
router.post("/limpar-agendamentos", async (req, res) => {
  try {
    const { password } = req.body;
    
    // Senha de segurança para evitar limpeza acidental
    const CLEANUP_PASSWORD = process.env.CLEANUP_PASSWORD || "LIMPAR_TODOS_AGENDAMENTOS_2026";
    
    if (password !== CLEANUP_PASSWORD) {
      console.log("❌ Tentativa de limpar agendamentos com senha incorreta");
      return res.status(401).json({
        error: "Senha incorreta",
        message: "Esta ação requer autenticação especial"
      });
    }

    console.log("🗑️ Iniciando limpeza de agendamentos via API...");
    console.log("⚠️ ATENÇÃO: Esta ação é IRREVERSÍVEL!");

    // Contar agendamentos antes
    const countBefore = await query("SELECT COUNT(*) as total FROM appointments");
    const totalBefore = parseInt(countBefore.rows[0].total);
    console.log(`📊 Agendamentos encontrados: ${totalBefore}`);

    if (totalBefore === 0) {
      return res.json({
        success: true,
        message: "Nenhum agendamento para remover. Banco já está limpo.",
        removed: 0,
        remaining: 0
      });
    }

    // Deletar todos os agendamentos
    console.log("🗑️ Deletando agendamentos...");
    await query("DELETE FROM appointments");
    
    // Verificar se foi limpo
    const countAfter = await query("SELECT COUNT(*) as total FROM appointments");
    const totalAfter = parseInt(countAfter.rows[0].total);
    
    console.log(`✅ ${totalBefore} agendamentos removidos com sucesso!`);
    console.log(`📊 Agendamentos restantes: ${totalAfter}`);

    res.json({
      success: true,
      message: `${totalBefore} agendamentos removidos com sucesso!`,
      removed: totalBefore,
      remaining: totalAfter,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error("❌ Erro ao limpar agendamentos:", error);
    res.status(500).json({
      error: "Erro ao limpar agendamentos",
      message: error.message
    });
  }
});

module.exports = router;
