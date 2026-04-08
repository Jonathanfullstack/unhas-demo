const express = require("express");
const router = express.Router();
const { query, findMany, insert, deleteRecord } = require("../config/database-production");

// GET /api/blocked-periods - Buscar todos os períodos bloqueados
router.get("/", async (req, res) => {
  try {
    console.log("🚫 Buscando períodos bloqueados...");
    // Verificar se a tabela existe antes de tentar buscar
    try {
      const blockedPeriods = await findMany("blocked_periods", {}, "start_date ASC");
      console.log(`✅ ${blockedPeriods.length} períodos bloqueados encontrados`);
      res.json(blockedPeriods);
    } catch (tableError) {
      // Se a tabela não existir, retornar array vazio
      if (tableError.message && tableError.message.includes("does not exist")) {
        console.log("⚠️ Tabela blocked_periods não existe ainda, retornando array vazio");
        res.json([]);
      } else {
        throw tableError;
      }
    }
  } catch (error) {
    console.error("❌ Erro ao buscar períodos bloqueados:", error);
    res.status(500).json({
      error: "Erro ao carregar períodos bloqueados",
      message: error.message,
    });
  }
});

// POST /api/blocked-periods - Criar novo período bloqueado
router.post("/", async (req, res) => {
  try {
    console.log("🚫 Criando período bloqueado...");
    const { start_date, end_date, reason } = req.body;

    // Validar dados
    if (!start_date || !end_date) {
      return res.status(400).json({
        error: "Data inicial e data final são obrigatórias",
      });
    }

    // Validar que end_date >= start_date
    if (new Date(end_date) < new Date(start_date)) {
      return res.status(400).json({
        error: "Data final deve ser maior ou igual à data inicial",
      });
    }

    const newBlockedPeriod = {
      start_date,
      end_date,
      reason: reason || "Período bloqueado",
    };

    const saved = await insert("blocked_periods", newBlockedPeriod);
    console.log("✅ Período bloqueado criado:", saved);

    res.status(201).json({
      success: true,
      message: "Período bloqueado criado com sucesso",
      blocked_period: saved,
    });
  } catch (error) {
    console.error("❌ Erro ao criar período bloqueado:", error);
    res.status(500).json({
      error: "Erro ao criar período bloqueado",
      message: error.message,
    });
  }
});

// DELETE /api/blocked-periods/:id - Remover período bloqueado
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🚫 Removendo período bloqueado ID: ${id}`);

    await deleteRecord("blocked_periods", { id: parseInt(id) });
    console.log("✅ Período bloqueado removido");

    res.json({
      success: true,
      message: "Período bloqueado removido com sucesso",
    });
  } catch (error) {
    console.error("❌ Erro ao remover período bloqueado:", error);
    res.status(500).json({
      error: "Erro ao remover período bloqueado",
      message: error.message,
    });
  }
});

// GET /api/blocked-periods/check - Verificar se uma data está bloqueada
router.get("/check", async (req, res) => {
  try {
    const { date } = req.query;
    if (!date) {
      return res.status(400).json({
        error: "Parâmetro 'date' é obrigatório",
      });
    }

    console.log(`🔍 Verificando se data ${date} está bloqueada...`);

    // Buscar períodos bloqueados que incluem esta data
    const blockedPeriods = await query(
      `SELECT * FROM blocked_periods 
       WHERE $1::date >= start_date AND $1::date <= end_date`,
      [date]
    );

    const isBlocked = blockedPeriods.rows.length > 0;
    console.log(`✅ Data ${date} está ${isBlocked ? "BLOQUEADA" : "DISPONÍVEL"}`);

    res.json({
      date,
      is_blocked: isBlocked,
      blocked_periods: blockedPeriods.rows,
    });
  } catch (error) {
    console.error("❌ Erro ao verificar data bloqueada:", error);
    res.status(500).json({
      error: "Erro ao verificar data bloqueada",
      message: error.message,
    });
  }
});

module.exports = router;

