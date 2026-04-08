const express = require("express");
const router = express.Router();
const { findMany, findOne } = require("../config/database-production");

// GET /api/services - Buscar todos os serviços
router.get("/", async (req, res) => {
  try {
    console.log("📋 Buscando todos os serviços...");

    const services = await findMany("services", {}, "id ASC");

    console.log(`✅ ${services.length} serviços encontrados`);
    console.log("📋 Serviços retornados:", services.map(s => ({ id: s.id, name: s.name })));
    
    // Sempre retornar array, mesmo se vazio
    if (!services || !Array.isArray(services)) {
      console.warn("⚠️ Serviços não é um array, retornando array vazio");
      return res.json([]);
    }
    
    res.json(services);
  } catch (error) {
    console.error("❌ Erro ao buscar serviços:", error);
    console.error("❌ Stack trace:", error.stack);
    res.status(500).json({
      error: "Erro ao carregar serviços",
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

// GET /api/services/:id - Buscar serviço específico
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`🔍 Buscando serviço ID: ${id}`);

    const service = await findOne("services", { id: parseInt(id) });

    if (!service) {
      return res.status(404).json({
        error: "Serviço não encontrado",
        id: id,
        timestamp: new Date().toISOString(),
      });
    }

    console.log(`✅ Serviço encontrado: ${service.name}`);
    res.json(service);
  } catch (error) {
    console.error("❌ Erro ao buscar serviço:", error);
    res.status(500).json({
      error: "Erro ao carregar serviço",
      message: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

module.exports = router;
