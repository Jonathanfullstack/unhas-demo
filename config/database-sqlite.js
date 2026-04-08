const sqlite3 = require("sqlite3").verbose();
const path = require("path");
require("dotenv").config();

// Configuração do banco de dados SQLite
const DATABASE_PATH = path.join(__dirname, "..", "clinica_node.db");

// Função para obter conexão com SQLite
const getConnection = () => {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(DATABASE_PATH, (err) => {
      if (err) {
        console.error("❌ Erro ao conectar com SQLite:", err);
        reject(err);
      } else {
        console.log("✅ Conectado ao SQLite:", DATABASE_PATH);
        resolve(db);
      }
    });
  });
};

// Função para testar conexão
const testConnection = async () => {
  try {
    const db = await getConnection();
    return new Promise((resolve, reject) => {
      db.get("SELECT datetime('now') as now", (err, row) => {
        if (err) {
          reject(err);
        } else {
          console.log("✅ Conexão com SQLite testada:", row.now);
          resolve(true);
        }
        db.close();
      });
    });
  } catch (err) {
    console.error("❌ Erro ao conectar com SQLite:", err);
    return false;
  }
};

// Inicializar banco de dados
const initDatabase = async () => {
  try {
    console.log("🔧 Inicializando banco de dados SQLite...");

    const db = await getConnection();

    return new Promise((resolve, reject) => {
      db.serialize(() => {
        // Criar tabela de serviços
        db.run(`
          CREATE TABLE IF NOT EXISTS services (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            duration INTEGER NOT NULL,
            price REAL NOT NULL,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        // Criar tabela de clientes
        db.run(`
          CREATE TABLE IF NOT EXISTS clients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT UNIQUE NOT NULL,
            appointment_count INTEGER DEFAULT 0,
            first_appointment DATE,
            last_appointment DATE,
            last_service TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `);

        // Criar tabela de agendamentos
        db.run(`
          CREATE TABLE IF NOT EXISTS appointments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            service_id INTEGER,
            service_name TEXT NOT NULL,
            date DATE NOT NULL,
            time TIME NOT NULL,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            notes TEXT,
            status TEXT DEFAULT 'confirmado',
            duration INTEGER NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (service_id) REFERENCES services (id),
            UNIQUE (date, time)
          )
        `);

        // Criar índices para performance
        db.run(
          `CREATE INDEX IF NOT EXISTS idx_appointments_date ON appointments(date)`
        );
        db.run(
          `CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status)`
        );
        db.run(
          `CREATE INDEX IF NOT EXISTS idx_appointments_phone ON appointments(phone)`
        );
        db.run(
          `CREATE INDEX IF NOT EXISTS idx_clients_phone ON clients(phone)`
        );

        // Verificar se existem serviços
        db.get("SELECT COUNT(*) as count FROM services", (err, row) => {
          if (err) {
            reject(err);
            return;
          }

          if (row.count === 0) {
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

            const stmt = db.prepare(
              "INSERT INTO services (name, duration, price, description) VALUES (?, ?, ?, ?)"
            );

            defaultServices.forEach((service) => {
              stmt.run(service);
            });

            stmt.finalize(() => {
              console.log(`✅ ${defaultServices.length} serviços inseridos!`);
              db.close();
              console.log("✅ Banco de dados SQLite inicializado com sucesso!");
              resolve(true);
            });
          } else {
            db.close();
            console.log("✅ Banco de dados SQLite inicializado com sucesso!");
            resolve(true);
          }
        });
      });
    });
  } catch (err) {
    console.error("❌ Erro ao inicializar banco de dados:", err);
    throw err;
  }
};

// Função para executar query
const query = async (text, params = []) => {
  const db = await getConnection();

  return new Promise((resolve, reject) => {
    if (text.trim().toUpperCase().startsWith("SELECT")) {
      db.all(text, params, (err, rows) => {
        if (err) {
          reject(err);
        } else {
          resolve({ rows });
        }
        db.close();
      });
    } else {
      db.run(text, params, function (err) {
        if (err) {
          reject(err);
        } else {
          resolve({ rows: [], rowCount: this.changes, lastID: this.lastID });
        }
        db.close();
      });
    }
  });
};

// Função para buscar um registro
const findOne = async (table, conditions) => {
  const whereClause = Object.keys(conditions)
    .map((key, index) => `${key} = ?`)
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
      .map((key, index) => `${key} = ?`)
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
  const placeholders = keys.map(() => "?").join(", ");

  const text = `INSERT INTO ${table} (${keys.join(
    ", "
  )}) VALUES (${placeholders})`;

  try {
    const result = await query(text, values);
    // Buscar o registro inserido
    const insertedRecord = await findOne(table, { id: result.lastID });
    return insertedRecord;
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

  const setClause = dataKeys.map((key) => `${key} = ?`).join(", ");
  const whereClause = conditionKeys.map((key) => `${key} = ?`).join(" AND ");

  const text = `UPDATE ${table} SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE ${whereClause}`;
  const allValues = [...dataValues, ...conditionValues];

  try {
    await query(text, allValues);
    // Buscar o registro atualizado
    const updatedRecord = await findOne(table, conditions);
    return updatedRecord;
  } catch (err) {
    console.error(`❌ Erro ao atualizar em ${table}:`, err);
    throw err;
  }
};

// Função para deletar registro
const deleteRecord = async (table, conditions) => {
  const whereClause = Object.keys(conditions)
    .map((key) => `${key} = ?`)
    .join(" AND ");

  // Primeiro buscar o registro que será deletado
  const recordToDelete = await findOne(table, conditions);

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
};
