const fs = require("fs");
const path = require("path");
const XLSX = require("../../node_modules/xlsx");
const bcrypt = require("../node_modules/bcryptjs");

const rootDir = path.join(__dirname, "..", "..");
const dataDir = path.join(rootDir, "data");
const outputPath = path.join(__dirname, "..", "database", "seed_tidb.sql");

// Excel files to seed into TiDB Cloud
const excelFiles = [
  "TỪ MỚI V12_FIXED.xlsx",
  "TỪ VỰNG VER 13_FIXED.xlsx",
  "TỪ VỰNG VER 14 - CÓ NGHĨA.xlsx",
];

function escapeSql(value) {
  if (value === null || value === undefined) return "NULL";
  const str = String(value)
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "''")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")
    .replace(/\0/g, "");
  return `'${str}'`;
}

function generateSeedSql() {
  const adminEmail = "admin@engmaster.com";
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || "admin123";
  const adminHash = bcrypt.hashSync(adminPassword, 10);

  const lines = [];
  lines.push("-- =====================================================================");
  lines.push("-- EngMaster SQL Seed cho TiDB Cloud / MySQL 8+");
  lines.push(`-- Generated at: ${new Date().toISOString()}`);
  lines.push("-- Bao gồm: Schema đầy đủ + Admin mặc định + Toàn bộ từ vựng Excel");
  lines.push("-- =====================================================================");
  lines.push("");
  lines.push("SET NAMES utf8mb4;");
  lines.push("");

  // Include schema
  const schemaPath = path.join(__dirname, "..", "database", "schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8").trim();
  lines.push(schemaSql);
  lines.push("");
  lines.push("-- =====================================================================");
  lines.push("-- 1. Tài khoản Admin mặc định (mật khẩu: admin123 — hãy đổi sau khi đăng nhập)");
  lines.push("-- =====================================================================");
  lines.push(
    `INSERT IGNORE INTO users (user_id, email, password_hash, role, status) VALUES (1, ${escapeSql(adminEmail)}, ${escapeSql(adminHash)}, 'admin', 'active');`
  );
  lines.push(
    "INSERT IGNORE INTO user_stats (user_id, xp, streak_days, last_active_date) VALUES (1, 0, 0, NULL);"
  );
  lines.push("");
  lines.push("-- =====================================================================");
  lines.push("-- 2. Dữ liệu chủ điểm (topics) & từ vựng (vocabularies)");
  lines.push("-- =====================================================================");
  lines.push("");

  let topicId = 0;
  let vocabId = 0;
  const BATCH_SIZE = 100;

  for (const fileName of excelFiles) {
    const filePath = path.join(dataDir, fileName);
    if (!fs.existsSync(filePath)) {
      console.warn(`SKIP (not found): ${filePath}`);
      continue;
    }

    const wb = XLSX.readFile(filePath);
    let fileVocabCount = 0;
    lines.push(`-- File: ${fileName} (${wb.SheetNames.length} sheets)`);

    for (const sheetName of wb.SheetNames) {
      const ws = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
      const vocabularies = [];

      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (row && row[1] != null && String(row[1]).trim() !== "") {
          const word = String(row[1]).trim();
          const ipa = row[2] != null ? String(row[2]).trim() : "";
          const meaning = row[3] != null ? String(row[3]).trim() : "";
          vocabularies.push({ word, ipa, meaning });
        }
      }

      if (vocabularies.length === 0) continue;

      topicId++;
      const cleanSheet = sheetName.trim();
      lines.push(
        `INSERT IGNORE INTO topics (topic_id, user_id, topic_name, session_name) VALUES (${topicId}, 1, ${escapeSql(cleanSheet)}, ${escapeSql(fileName)});`
      );

      for (let i = 0; i < vocabularies.length; i += BATCH_SIZE) {
        const chunk = vocabularies.slice(i, i + BATCH_SIZE);
        const values = chunk.map((v) => {
          vocabId++;
          return `(${vocabId}, ${topicId}, ${escapeSql(v.word)}, ${escapeSql(v.ipa)}, ${escapeSql(v.meaning)})`;
        });
        lines.push(
          `INSERT IGNORE INTO vocabularies (vocabulary_id, topic_id, word, ipa, meaning) VALUES\n  ${values.join(",\n  ")};`
        );
      }

      lines.push("");
      fileVocabCount += vocabularies.length;
    }

    console.log(`Processed "${fileName}": ${wb.SheetNames.length} sheets, ${fileVocabCount} vocabularies`);
  }

  // Ensure AUTO_INCREMENT counters are set cleanly for future inserts
  lines.push("-- =====================================================================");
  lines.push("-- 3. Cập nhật AUTO_INCREMENT");
  lines.push("-- =====================================================================");
  lines.push(`ALTER TABLE users AUTO_INCREMENT = 2;`);
  lines.push(`ALTER TABLE topics AUTO_INCREMENT = ${topicId + 1};`);
  lines.push(`ALTER TABLE vocabularies AUTO_INCREMENT = ${vocabId + 1};`);
  lines.push("");

  fs.writeFileSync(outputPath, lines.join("\n"), "utf8");
  const sizeKB = (fs.statSync(outputPath).size / 1024).toFixed(1);
  console.log(`\nDONE! Generated: ${outputPath}`);
  console.log(`Total topics: ${topicId} | Total vocabularies: ${vocabId} | Size: ${sizeKB} KB`);
}

generateSeedSql();
