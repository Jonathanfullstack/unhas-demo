const { Pool } = require("pg");
require("dotenv").config();

// Sem DATABASE_URL = usar SQLite (local). Com DATABASE_URL = PostgreSQL (ex.: Railway).
// Assim funciona mesmo com NODE_ENV=production no .env local.
const useSqliteByDefault =
  !process.env.DATABASE_URL || process.env.DATABASE_URL.trim() === "";

let useSQLiteFallback = false;
let sqliteModule = null;
let usePostgreSQL = true;
let sqliteInitDone = false;
let sqliteInitPromise = null;

if (useSqliteByDefault) {
  try {
    sqliteModule = require("./database-sqlite");
    useSQLiteFallback = true;
    usePostgreSQL = false;
    console.log(
      "🔧 Sem DATABASE_URL: usando SQLite (agendamentos serão salvos no painel)."
    );
  } catch (e) {
    console.warn("⚠️ Não foi possível carregar SQLite:", e.message);
  }
}

console.log("🔧 Debug Database Config:");
console.log("NODE_ENV:", process.env.NODE_ENV);
console.log("DATABASE_URL exists:", !!process.env.DATABASE_URL);
console.log("useSQLiteFallback:", useSQLiteFallback);

// Configuração PostgreSQL (usada só quando não estamos em fallback SQLite)
const dbConfig = process.env.DATABASE_URL
  ? {
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 10, // Reduzir pool para evitar muitas conexões
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      // Reconectar automaticamente em caso de erro
      allowExitOnIdle: false,
    }
  : {
      user: process.env.DB_USER || "postgres",
      host: process.env.DB_HOST || "localhost",
      database: process.env.DB_NAME || "clinica_estetica",
      password: process.env.DB_PASSWORD || "password",
      port: process.env.DB_PORT || 5432,
      ssl:
        process.env.NODE_ENV === "production"
          ? { rejectUnauthorized: false }
          : false,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      allowExitOnIdle: false,
    };

// Pool PostgreSQL (sempre usado)
const pool = new Pool(dbConfig);

pool.on("connect", () => {
  console.log("✅ PostgreSQL conectado");
});

pool.on("error", (err) => {
  console.error("❌ Erro PostgreSQL (pool):", err.message);
  console.error("❌ Código do erro:", err.code);
  // Não encerrar o processo - o pool gerencia reconexões
});

// SQLite REMOVIDO - Apenas PostgreSQL

// Função unificada para conexão (PostgreSQL). Com SQLite fallback não usamos transação.
const getConnection = async () => {
  if (useSQLiteFallback) {
    throw new Error(
      "getConnection não disponível com SQLite. Use query/insert no caminho simples."
    );
  }
  return await pool.connect();
};

// Teste de conexão (sempre PostgreSQL)
const testConnection = async () => {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT NOW()");
    console.log("✅ PostgreSQL testado:", result.rows[0].now);
    client.release();
    return true;
  } catch (err) {
    console.error("❌ Erro teste conexão PostgreSQL:", err);
    return false;
  }
};

// Inicializar banco (SQLite se fallback, senão PostgreSQL)
const initDatabase = async (retries = 3) => {
  if (useSQLiteFallback && sqliteModule) {
    await sqliteModule.initDatabase();
    console.log("✅ SQLite inicializado. Agendamentos serão salvos no painel.");
    return true;
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      console.log(
        `🔧 Inicializando PostgreSQL... (tentativa ${attempt}/${retries})`
      );

      await initPostgreSQL();

      console.log("✅ Banco inicializado com sucesso!");
      return true;
    } catch (err) {
      console.error(
        `❌ Erro inicialização (tentativa ${attempt}/${retries}):`,
        err.message
      );

      if (attempt < retries) {
        const waitTime = attempt * 2000; // 2s, 4s, 6s
        console.log(`⏳ Aguardando ${waitTime}ms antes de tentar novamente...`);
        await new Promise((resolve) => setTimeout(resolve, waitTime));
      } else {
        // Fallback para SQLite quando PostgreSQL indisponível (desenvolvimento ou sem DATABASE_URL)
        const canUseSQLite =
          process.env.NODE_ENV !== "production" || !process.env.DATABASE_URL;
        if (canUseSQLite) {
          try {
            console.log(
              "⚠️ PostgreSQL indisponível. Tentando SQLite como fallback..."
            );
            sqliteModule = require("./database-sqlite");
            await sqliteModule.initDatabase();
            useSQLiteFallback = true;
            usePostgreSQL = false;
            console.log(
              "✅ SQLite ativado. Agendamentos serão salvos no painel administrativo."
            );
            return true;
          } catch (sqliteErr) {
            console.error("❌ Erro ao iniciar SQLite:", sqliteErr.message);
          }
        }
        console.error("❌ Erro inicialização após todas as tentativas:", err);
        throw err;
      }
    }
  }
};

// Inicializar PostgreSQL
const initPostgreSQL = async () => {
  let client;
  try {
    client = await pool.connect();

    // Criar tabelas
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
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Remover constraint antiga se existir (para migração)
    try {
      await client.query(
        `ALTER TABLE appointments DROP CONSTRAINT IF EXISTS unique_appointment`
      );
      console.log("✅ Constraint unique_appointment removida (se existia)");
    } catch (dropError) {
      // Ignorar erro se a constraint não existir
      if (!dropError.message || !dropError.message.includes("does not exist")) {
        console.warn("⚠️ Erro ao remover constraint:", dropError.message);
      } else {
        console.log(
          "ℹ️ Constraint unique_appointment não existe ou já foi removida"
        );
      }
    }

    // Remover índice único antigo se existir (pode ter sido criado como índice)
    try {
      await client.query(`DROP INDEX IF EXISTS unique_appointment`);
      console.log("✅ Índice unique_appointment removido (se existia)");
    } catch (dropIndexError) {
      // Ignorar erro
      console.log("ℹ️ Índice unique_appointment não existe ou já foi removido");
    }

    // Criar índice único parcial: IMPEDE dois agendamentos confirmados no mesmo (date, time)
    // Sem este índice, duas pessoas podem agendar o mesmo horário (race condition).
    try {
      await client.query(`DROP INDEX IF EXISTS unique_confirmed_appointment`);
      await client.query(`
        CREATE UNIQUE INDEX unique_confirmed_appointment 
        ON appointments (date, time) 
        WHERE LOWER(TRIM(COALESCE(status, ''))) IN ('confirmed', 'confirmado')
      `);
      console.log(
        "✅ Índice único parcial criado (impede agendamento duplicado no mesmo horário)"
      );
    } catch (indexError) {
      console.error(
        "❌ ERRO CRÍTICO ao criar índice único (agendamentos duplicados podem ocorrer!):",
        indexError.message
      );
      // Tentar novamente uma vez (ex.: tabela já em uso)
      try {
        await client.query(`
          CREATE UNIQUE INDEX IF NOT EXISTS unique_confirmed_appointment 
          ON appointments (date, time) 
          WHERE LOWER(TRIM(COALESCE(status, ''))) IN ('confirmed', 'confirmado')
        `);
        console.log("✅ Índice único criado na segunda tentativa.");
      } catch (retryErr) {
        console.error("❌ Segunda tentativa falhou:", retryErr.message);
      }
    }

    // Índices
    await client.query(
      `CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(date)`
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status)`
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS idx_appointments_phone ON appointments(phone)`
    );
    await client.query(
      `CREATE INDEX IF NOT EXISTS idx_clients_phone ON clients(phone)`
    );

    // Criar tabela de períodos bloqueados (para manutenção, feriados, etc)
    try {
      await client.query(`
        CREATE TABLE IF NOT EXISTS blocked_periods (
          id SERIAL PRIMARY KEY,
          start_date DATE NOT NULL,
          end_date DATE NOT NULL,
          reason TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT valid_date_range CHECK (end_date >= start_date)
        )
      `);

      await client.query(
        `CREATE INDEX IF NOT EXISTS idx_blocked_periods_dates ON blocked_periods(start_date, end_date)`
      );
      console.log("✅ Tabela blocked_periods criada/verificada");
    } catch (blockedTableError) {
      console.warn(
        "⚠️ Erro ao criar tabela blocked_periods (não crítico):",
        blockedTableError.message
      );
      // Continuar mesmo se houver erro - a tabela pode já existir
    }

    // Inserir serviços padrão
    try {
      const servicesCount = await client.query("SELECT COUNT(*) FROM services");
      const count = parseInt(servicesCount.rows[0].count);
      console.log(`📊 Serviços existentes no banco: ${count}`);

      if (count === 0) {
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

        let insertedCount = 0;
        for (const service of defaultServices) {
          try {
            // Verificar se o serviço já existe antes de inserir
            const existingService = await client.query(
              "SELECT id FROM services WHERE name = $1",
              [service[0]]
            );

            if (existingService.rows.length === 0) {
              // Serviço não existe, inserir
              await client.query(
                "INSERT INTO services (name, duration, price, description) VALUES ($1, $2, $3, $4)",
                service
              );
              insertedCount++;
              console.log(`✅ Serviço inserido: ${service[0]}`);
            } else {
              console.log(`ℹ️ Serviço já existe, pulando: ${service[0]}`);
            }
          } catch (insertError) {
            console.error(
              `❌ Erro ao inserir serviço ${service[0]}:`,
              insertError.message
            );
          }
        }

        console.log(
          `✅ ${insertedCount}/${defaultServices.length} serviços inseridos!`
        );
      } else {
        console.log(
          `ℹ️ ${count} serviços já existem no banco, pulando inserção.`
        );
      }
    } catch (servicesError) {
      console.error("❌ Erro ao verificar/inserir serviços:", servicesError);
      // Não lançar erro, apenas logar - o banco pode funcionar sem serviços iniciais
    }

    console.log("✅ Todas as tabelas criadas com sucesso!");
  } catch (err) {
    console.error("❌ Erro ao criar tabelas:", err);
    throw err;
  } finally {
    if (client) {
      client.release();
    }
  }
};

// Converte placeholders PostgreSQL ($1, $2) para SQLite (?)
const convertPlaceholdersToSqlite = (text) =>
  text.replace(/\$\d+(::\w+)?/g, "?");

// Query: PostgreSQL ou SQLite (fallback)
const queryPg = async (text, params = [], retries = 2) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    let client;
    try {
      client = await pool.connect();
      const result = await client.query(text, params);
      client.release();
      return result;
    } catch (err) {
      if (client) {
        try {
          client.release();
        } catch (releaseErr) {
          console.error("❌ Erro ao liberar cliente:", releaseErr);
        }
      }

      if (
        attempt < retries &&
        (err.code === "ECONNRESET" ||
          err.code === "ENOTFOUND" ||
          err.message?.includes("Connection terminated") ||
          err.message?.includes("Connection closed"))
      ) {
        console.warn(
          `⚠️ Erro de conexão (tentativa ${attempt}/${retries}), tentando novamente...`,
          err.message
        );
        await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
        continue;
      }

      console.error(
        `❌ Erro na query (tentativa ${attempt}/${retries}):`,
        err.message
      );
      throw err;
    }
  }
};

const ensureSqliteInit = async () => {
  if (!sqliteModule) return;
  if (sqliteInitDone) return;
  if (sqliteInitPromise) return sqliteInitPromise;
  sqliteInitPromise = sqliteModule.initDatabase().then(() => {
    sqliteInitDone = true;
    console.log("✅ SQLite pronto para uso.");
  });
  return sqliteInitPromise;
};

const querySqlite = async (text, params = []) => {
  await ensureSqliteInit();
  const converted = convertPlaceholdersToSqlite(text);
  // INSERT ... RETURNING *: SQLite não suporta; fazer INSERT e depois SELECT
  if (converted.includes("RETURNING *")) {
    const insertSql = converted.replace(/\s*RETURNING\s*\*\s*$/i, "");
    const tableMatch = insertSql.match(/INSERT\s+INTO\s+(\w+)/i);
    const table = tableMatch ? tableMatch[1] : "appointments";
    const result = await sqliteModule.query(insertSql, params);
    const lastID = result.lastID;
    if (lastID == null) return result;
    const selectResult = await sqliteModule.query(
      `SELECT * FROM ${table} WHERE id = ?`,
      [lastID]
    );
    const rows =
      selectResult.rows && selectResult.rows.length
        ? [selectResult.rows[0]]
        : [];
    return { rows, rowCount: rows.length };
  }
  return sqliteModule.query(converted, params);
};

const query = async (text, params = [], retries = 2) => {
  if (useSQLiteFallback && sqliteModule) {
    return querySqlite(text, params);
  }
  return queryPg(text, params, retries);
};

// Funções CRUD (sempre PostgreSQL)
const findOne = async (table, conditions) => {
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

const insert = async (table, data) => {
  console.log(`💾 [insert] Inserindo em ${table}:`, data);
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

const deleteRecord = async (table, conditions) => {
  // Primeiro buscar o registro que será deletado
  const recordToDelete = await findOne(table, conditions);

  const whereClause = Object.keys(conditions)
    .map((key, index) => `${key} = $${index + 1}`)
    .join(" AND ");

  const text = `DELETE FROM ${table} WHERE ${whereClause}`;
  const values = Object.values(conditions);

  try {
    await query(text, values);
    return recordToDelete;
  } catch (err) {
    console.error(`❌ Erro ao deletar em ${table}:`, err);
    throw err;
  }
};

module.exports = {
  query,
  findOne,
  findMany,
  insert,
  update,
  deleteRecord,
  testConnection,
  initDatabase,
  usePostgreSQL,
  getConnection,
  pool,
  useSQLiteFallback: () => useSQLiteFallback,
};
