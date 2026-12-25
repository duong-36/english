const pool = require("../config/db");

const canModifyTopic = (user, topicUserId) =>
  user && (user.role === "admin" || Number(user.user_id) === Number(topicUserId));

exports.uploadExcel = async (req, res) => {
  const excelData = Array.isArray(req.body) ? req.body : req.body.excelData;

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    let totalTopics = 0, totalVocabularies = 0;

    for (const sheet of excelData) {
      const { sheetName, fileName, vocabularies } = sheet;
      if (!vocabularies || vocabularies.length === 0) continue;

      const [existing] = await connection.execute(
        "SELECT topic_id, user_id FROM topics WHERE topic_name = ? AND session_name = ?",
        [sheetName, fileName || sheetName]
      );
      if (existing.length > 0) {
        const unauthorized = existing.find((e) => !canModifyTopic(req.user, e.user_id));
        if (unauthorized) {
          await connection.rollback();
          return res.status(403).json({
            success: false,
            message: `Bạn không có quyền ghi đè bộ từ "${sheetName}" của người khác.`,
          });
        }
        const idsToDelete = existing.map((e) => e.topic_id);
        await connection.query("DELETE FROM topics WHERE topic_id IN (?)", [idsToDelete]);
      }

      const [topicResult] = await connection.execute(
        "INSERT INTO topics (user_id, topic_name, session_name) VALUES (?, ?, ?)",
        [req.user.user_id, sheetName, fileName || sheetName]
      );
      const topicId = topicResult.insertId;
      totalTopics++;

      const placeholders = vocabularies.map(() => "(?, ?, ?, ?)").join(", ");
      const values = vocabularies.flatMap((v) => [topicId, v.word || "", v.ipa || "", v.meaning || ""]);

      await connection.execute(
        `INSERT INTO vocabularies (topic_id, word, ipa, meaning) VALUES ${placeholders}`,
        values
      );
      totalVocabularies += vocabularies.length;
    }

    await connection.commit();
    res.status(200).json({ success: true, message: "Import thành công.", data: { topicsCreated: totalTopics } });
  } catch (error) {
    await connection.rollback();
    res.status(500).json({ success: false, message: "Import thất bại!", error: error.message });
  } finally {
    connection.release();
  }
};

exports.getTopics = async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT t.topic_id, t.user_id, t.topic_name, t.session_name, t.created_at,
             COUNT(v.vocabulary_id) AS vocab_count
      FROM topics t
      LEFT JOIN vocabularies v ON t.topic_id = v.topic_id
      GROUP BY t.topic_id
      ORDER BY t.created_at DESC
    `);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getVocabularies = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      "SELECT * FROM vocabularies WHERE topic_id = ? ORDER BY vocabulary_id ASC",
      [req.params.topicId]
    );
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.addVocab = async (req, res) => {
  const { topicId } = req.params;
  const word = String(req.body.word || "").trim();
  const ipa = String(req.body.ipa || "").trim();
  const meaning = String(req.body.meaning || "").trim();

  if (!word || !meaning) {
    return res.status(400).json({ success: false, message: "Từ tiếng Anh và nghĩa tiếng Việt không được để trống." });
  }

  try {
    const [topics] = await pool.execute("SELECT topic_id, user_id FROM topics WHERE topic_id = ?", [topicId]);
    if (topics.length === 0) {
      return res.status(404).json({ success: false, message: "Không tìm thấy bộ từ vựng." });
    }
    if (!canModifyTopic(req.user, topics[0].user_id)) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền thêm từ vào bộ từ này." });
    }

    const [result] = await pool.execute(
      "INSERT INTO vocabularies (topic_id, word, ipa, meaning) VALUES (?, ?, ?, ?)",
      [topicId, word, ipa, meaning]
    );
    res.status(201).json({
      success: true,
      message: "Đã thêm từ vựng.",
      data: { vocabulary_id: result.insertId, topic_id: Number(topicId), word, ipa, meaning },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateVocab = async (req, res) => {
  const { vocabId } = req.params;
  const word = String(req.body.word || "").trim();
  const ipa = String(req.body.ipa || "").trim();
  const meaning = String(req.body.meaning || "").trim();

  if (!word || !meaning) {
    return res.status(400).json({ success: false, message: "Từ tiếng Anh và nghĩa tiếng Việt không được để trống." });
  }

  try {
    const [rows] = await pool.execute(
      `SELECT v.vocabulary_id, t.user_id
       FROM vocabularies v
       JOIN topics t ON v.topic_id = t.topic_id
       WHERE v.vocabulary_id = ?`,
      [vocabId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Không tìm thấy từ vựng." });
    }
    if (!canModifyTopic(req.user, rows[0].user_id)) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền sửa từ vựng này." });
    }

    await pool.execute(
      "UPDATE vocabularies SET word = ?, ipa = ?, meaning = ? WHERE vocabulary_id = ?",
      [word, ipa, meaning, vocabId]
    );
    res.json({
      success: true,
      message: "Đã cập nhật từ vựng.",
      data: { vocabulary_id: Number(vocabId), word, ipa, meaning },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteTopic = async (req, res) => {
  try {
    const [topics] = await pool.execute("SELECT topic_id, user_id FROM topics WHERE topic_id = ?", [req.params.topicId]);
    if (topics.length === 0) return res.status(404).json({ success: false, message: "Không tìm thấy bộ từ vựng." });
    if (!canModifyTopic(req.user, topics[0].user_id)) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền xóa bộ từ vựng này." });
    }

    await pool.execute("DELETE FROM topics WHERE topic_id = ?", [req.params.topicId]);
    res.json({ success: true, message: "Đã xóa bộ từ vựng thành công." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteVocab = async (req, res) => {
  try {
    const [rows] = await pool.execute(
      `SELECT v.vocabulary_id, t.user_id
       FROM vocabularies v
       JOIN topics t ON v.topic_id = t.topic_id
       WHERE v.vocabulary_id = ?`,
      [req.params.vocabId]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: "Không tìm thấy từ vựng." });
    if (!canModifyTopic(req.user, rows[0].user_id)) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền xóa từ vựng này." });
    }

    await pool.execute("DELETE FROM vocabularies WHERE vocabulary_id = ?", [req.params.vocabId]);
    res.json({ success: true, message: "Đã xóa từ vựng." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAllMeaningsMap = async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT LOWER(TRIM(word)) as word, TRIM(meaning) as meaning FROM vocabularies WHERE word IS NOT NULL AND meaning IS NOT NULL"
    );
    const map = {};
    for (const r of rows) {
      const w = r.word;
      const m = r.meaning;
      if (!w || !m) continue;
      if (!map[w]) map[w] = [];
      if (!map[w].includes(m)) {
        map[w].push(m);
      }
    }
    res.json({ success: true, data: map });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
