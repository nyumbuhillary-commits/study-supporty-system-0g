const fs = require("node:fs");
const path = require("node:path");
const sqlite3 = require("sqlite3").verbose();

const databasePath = path.resolve(
  process.env.DB_PATH || path.join(__dirname, "database.db")
);

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const database = new sqlite3.Database(databasePath);

function query(sql, parameters = []) {
  return new Promise((resolve, reject) => {
    database.all(sql, parameters, (error, rows) => {
      if (error) {
        return reject(error);
      }

      return resolve({ rows, rowCount: rows.length });
    });
  });
}

function execute(sql) {
  return new Promise((resolve, reject) => {
    database.exec(sql, (error) => {
      if (error) {
        return reject(error);
      }

      return resolve();
    });
  });
}

function getDatabaseErrorMessage(error) {
  if (error && typeof error.code === "string" && error.code.startsWith("SQLITE_")) {
    return `SQLite database error: ${error.message}`;
  }

  return null;
}

async function initializeDatabase() {
  const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  const seed = fs.readFileSync(path.join(__dirname, "seed.sql"), "utf8");

  await execute(schema);
  await execute(seed);
}

function closeDatabase() {
  return new Promise((resolve, reject) => {
    database.close((error) => {
      if (error) {
        return reject(error);
      }

      return resolve();
    });
  });
}

module.exports = { query, initializeDatabase, getDatabaseErrorMessage, closeDatabase };
