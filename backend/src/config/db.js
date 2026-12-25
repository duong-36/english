const mysql = require("mysql2/promise");

const host = process.env.DB_HOST || "localhost";
const useSSL =
  process.env.DB_SSL === "true" ||
  (process.env.DB_SSL !== "false" && host.includes("tidbcloud.com"));

const poolConfig = {
  host,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "english",
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
};

if (useSSL) {
  poolConfig.ssl = {
    minVersion: "TLSv1.2",
    rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false",
  };
}

const pool = mysql.createPool(poolConfig);

module.exports = pool;
