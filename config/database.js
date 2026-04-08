const { Pool } = require("pg");
require("dotenv").config();

// Configuração do banco de dados PostgreSQL
const dbConfig = {
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "clinica_estetica",
  password: process.env.DB_PASSWORD || "password",
  port: process.env.DB_PORT || 5432,
  ssl:
    process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: false }
      : false,
  max: 20, // máximo de conexões na pool
  idleTimeoutMillis: 30000, // tempo limite para conexões inativas
  connectionTimeoutMillis: 10000, // tempo limite para novas conexões
};

// Criar pool de conexões
const pool = new Pool(dbConfig);

// Configurar event listeners para debugging
pool.on("connect", (client) => {
  console.log("✅ Nova conexão estabelecida com PostgreSQL");
});

pool.on("error", (err, client) => {
  console.error("❌ Erro inesperado no cliente PostgreSQL:", err);
});

// Função para testar conexão
const testConnection = async () => {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT NOW()");
    console.log("✅ Conexão com PostgreSQL testada:", result.rows[0].now);
    client.release();
    return true;
  } catch (err) {
    console.error("❌ Erro ao conectar com PostgreSQL:", err);
    return false;
  }
};

// Inicializar banco de dados
const initDatabase = async () => {
  try {
    console.log("🔧 Inicializando banco de dados PostgreSQL...");

    const client = await pool.connect();

    // Criar tabela de serviços
    await client.query(`
      CREATE TABLE IF NOT EXISTS services (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        duration INTEGER NOT NULL,
        price DECIMAL(10,2) NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Criar tabela de clientes
    await client.query(`
      CREATE TABLE IF NOT EXISTS clients (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        phone VARCHAR(20) UNIQUE NOT NULL,
        appointment_count INTEGER DEFAULT 0,
        first_appointment DATE,
        last_appointment DATE,
        last_service VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Criar tabela de agendamentos
    await client.query(`
      CREATE TABLE IF NOT EXISTS appointments (
        id SERIAL PRIMARY KEY,
        service_id INTEGER REFERENCES services(id),
        service_name VARCHAR(255) NOT NULL,
        date DATE NOT NULL,
        time TIME NOT NULL,
        name VARCHAR(255) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        notes TEXT,
        status VARCHAR(50) DEFAULT 'confirmado',
        duration INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        
        CONSTRAINT unique_appointment UNIQUE (date, time)
      )
    `);

    // Criar índices para performance
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(date);
      CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
      CREATE INDEX IF NOT EXISTS idx_appointments_phone ON appointments(phone);
      CREATE INDEX IF NOT EXISTS idx_clients_phone ON clients(phone);
    `);

    // Inserir serviços padrão se não existirem
    const servicesCount = await client.query("SELECT COUNT(*) FROM services");
    if (parseInt(servicesCount.rows[0].count) === 0) {
      console.log("📋 Inserindo serviços padrão...");

      const defaultServices = [
        [
          "Alongamento de Fibra de Vidro",
          120,
          180.0,
          "Alongamento de unhas com fibra de vidro - Duração: 2 horas",
        ],
        [
          "Alongamento em Gel",
          120,
          180.0,
          "Alongamento de unhas com gel acrílico - Duração: 2 horas",
        ],
        [
          "Esmaltação em Gel",
          120,
          70.0,
          "Esmaltação em gel para unhas naturais - Duração: 2 horas",
        ],
        [
          "Blindagem",
          120,
          120.0,
          "Blindagem de unhas para fortalecimento - Duração: 2 horas",
        ],
        [
          "Manutenção de Alongamento",
          120,
          110.0,
          "Manutenção e preenchimento de alongamentos - Duração: 2 horas",
        ],
        [
          "Manutenção de Blindagem",
          120,
          90.0,
          "Manutenção e retoque de blindagem - Duração: 2 horas",
        ],
      ];

      for (const service of defaultServices) {
        await client.query(
          "INSERT INTO services (name, duration, price, description) VALUES ($1, $2, $3, $4)",
          service
        );
      }

      console.log(`✅ ${defaultServices.length} serviços inseridos!`);
    }

    client.release();
    console.log("✅ Banco de dados PostgreSQL inicializado com sucesso!");
    return true;
  } catch (err) {
    console.error("❌ Erro ao inicializar banco de dados:", err);
    throw err;
  }
};

// Função para executar query com error handling
const query = async (text, params) => {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    console.log("✅ Query executada", {
      text: text.substring(0, 50),
      duration,
      rows: res.rowCount,
    });
    return res;
  } catch (err) {
    console.error("❌ Erro na query:", {
      text: text.substring(0, 50),
      error: err.message,
    });
    throw err;
  }
};

// Função para buscar um registro
const findOne = async (table, conditions, params) => {
  const whereClause = Object.keys(conditions)
    .map((key, index) => `${key} = $${index + 1}`)
    .join(" AND ");
  const text = `SELECT * FROM ${table} WHERE ${whereClause} LIMIT 1`;
  const values = Object.values(conditions);

  try {
    const result = await query(text, values);
    return result.rows[0] || null;
  } catch (err) {
    console.error(`❌ Erro ao buscar em ${table}:`, err);
    throw err;
  }
};

// Função para buscar múltiplos registros
const findMany = async (
  table,
  conditions = {},
  orderBy = "id DESC",
  limit = null
) => {
  let text = `SELECT * FROM ${table}`;
  let values = [];

  if (Object.keys(conditions).length > 0) {
    const whereClause = Object.keys(conditions)
      .map((key, index) => `${key} = $${index + 1}`)
      .join(" AND ");
    text += ` WHERE ${whereClause}`;
    values = Object.values(conditions);
  }

  if (orderBy) {
    text += ` ORDER BY ${orderBy}`;
  }

  if (limit) {
    text += ` LIMIT ${limit}`;
  }

  try {
    const result = await query(text, values);
    return result.rows;
  } catch (err) {
    console.error(`❌ Erro ao buscar em ${table}:`, err);
    throw err;
  }
};

// Função para inserir registro
const insert = async (table, data) => {
  const keys = Object.keys(data);
  const values = Object.values(data);
  const placeholders = keys.map((_, index) => `$${index + 1}`).join(", ");

  const text = `INSERT INTO ${table} (${keys.join(
    ", "
  )}) VALUES (${placeholders}) RETURNING *`;

  try {
    const result = await query(text, values);
    return result.rows[0];
  } catch (err) {
    console.error(`❌ Erro ao inserir em ${table}:`, err);
    throw err;
  }
};

// Função para atualizar registro
const update = async (table, data, conditions) => {
  const dataKeys = Object.keys(data);
  const dataValues = Object.values(data);
  const conditionKeys = Object.keys(conditions);
  const conditionValues = Object.values(conditions);

  const setClause = dataKeys
    .map((key, index) => `${key} = $${index + 1}`)
    .join(", ");
  const whereClause = conditionKeys
    .map((key, index) => `${key} = $${dataKeys.length + index + 1}`)
    .join(" AND ");

  const text = `UPDATE ${table} SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE ${whereClause} RETURNING *`;
  const allValues = [...dataValues, ...conditionValues];

  try {
    const result = await query(text, allValues);
    return result.rows[0];
  } catch (err) {
    console.error(`❌ Erro ao atualizar em ${table}:`, err);
    throw err;
  }
};

// Função para deletar registro
const deleteRecord = async (table, conditions) => {
  const whereClause = Object.keys(conditions)
    .map((key, index) => `${key} = $${index + 1}`)
    .join(" AND ");
  const text = `DELETE FROM ${table} WHERE ${whereClause} RETURNING *`;
  const values = Object.values(conditions);

  try {
    const result = await query(text, values);
    return result.rows[0];
  } catch (err) {
    console.error(`❌ Erro ao deletar em ${table}:`, err);
    throw err;
  }
};

module.exports = {
  pool,
  query,
  findOne,
  findMany,
  insert,
  update,
  deleteRecord,
  testConnection,
  initDatabase,
};
