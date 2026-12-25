const pool = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const JWT_SECRET = process.env.JWT_SECRET || "engmaster_super_secret_key_12345";

exports.register = async (req, res) => {
  const { email, password } = req.body;

  try {
    const [existing] = await pool.execute("SELECT * FROM users WHERE email = ?", [email]);
    if (existing.length > 0) return res.status(400).json({ success: false, message: "Email đã tồn tại." });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      let result;
      try {
        [result] = await connection.execute("INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'user')", [email, hashedPassword]);
      } catch (insertErr) {
        if (insertErr.code === 'ER_BAD_FIELD_ERROR' || insertErr.message.includes('Unknown column')) {
          [result] = await connection.execute("INSERT INTO users (email, password_hash) VALUES (?, ?)", [email, hashedPassword]);
        } else {
          throw insertErr;
        }
      }
      const userId = result.insertId;
      await connection.execute("INSERT INTO user_stats (user_id, xp, streak_days) VALUES (?, 0, 0)", [userId]);
      await connection.commit();
      
      const token = jwt.sign({ user_id: userId, email, role: 'user' }, JWT_SECRET, { expiresIn: '30d' });
      res.json({ success: true, message: "Đăng ký thành công", token, user: { user_id: userId, email, role: 'user' } });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const [users] = await pool.execute("SELECT * FROM users WHERE email = ?", [email]);
    if (users.length === 0) return res.status(400).json({ success: false, message: "Sai email hoặc mật khẩu." });
    
    const user = users[0];
    
    if (user.status === 'banned') {
      return res.status(403).json({ success: false, message: 'Tài khoản của bạn đã bị khóa.' });
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) return res.status(400).json({ success: false, message: "Sai email hoặc mật khẩu." });

    let role = user.role || 'user';
    if (user.email === 'admin@engmaster.com') {
      role = 'admin'; // Override quyền luôn thành admin
    }

    const token = jwt.sign({ user_id: user.user_id, email: user.email, role: role }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ success: true, message: "Đăng nhập thành công", token, user: { user_id: user.user_id, email: user.email, role: role, display_name: user.display_name || null } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getStats = async (req, res) => {
  try {
    const [stats] = await pool.execute("SELECT xp, streak_days FROM user_stats WHERE user_id = ?", [req.user.user_id]);
    res.json({ success: true, data: stats[0] || { xp: 0, streak_days: 0 } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.getLeaderboard = async (req, res) => {
  try {
    const [topUsers] = await pool.execute(`
      SELECT u.user_id, u.email, u.display_name, s.xp, s.streak_days 
      FROM users u
      JOIN user_stats s ON u.user_id = s.user_id
      ORDER BY s.xp DESC, s.streak_days DESC
      LIMIT 10
    `);
    
    // Prefer display_name; fallback to masked email for privacy
    const maskedUsers = topUsers.map(user => {
      if (user.display_name && user.display_name.trim()) {
        return { ...user, email: user.display_name.trim() };
      }
      const parts = user.email.split('@');
      const maskedName = parts[0].length > 2 ? parts[0].substring(0, 2) + '***' : parts[0] + '***';
      return { ...user, email: `${maskedName}@${parts[1]}` };
    });

    res.json({ success: true, data: maskedUsers });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateProfile = async (req, res) => {
  const displayName = String(req.body.display_name || "").trim();
  if (displayName.length > 100) {
    return res.status(400).json({ success: false, message: "Tên hiển thị tối đa 100 ký tự." });
  }
  try {
    await pool.execute("UPDATE users SET display_name = ? WHERE user_id = ?", [displayName || null, req.user.user_id]);
    res.json({ success: true, message: "Đã cập nhật tên hiển thị.", data: { display_name: displayName || null } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ success: false, message: "Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới." });
  }
  if (String(newPassword).length < 6) {
    return res.status(400).json({ success: false, message: "Mật khẩu mới phải có ít nhất 6 ký tự." });
  }
  try {
    const [users] = await pool.execute("SELECT password_hash FROM users WHERE user_id = ?", [req.user.user_id]);
    if (users.length === 0) return res.status(404).json({ success: false, message: "Không tìm thấy tài khoản." });

    const valid = await bcrypt.compare(currentPassword, users[0].password_hash);
    if (!valid) return res.status(400).json({ success: false, message: "Mật khẩu hiện tại không đúng." });

    const salt = await bcrypt.genSalt(10);
    const newHash = await bcrypt.hash(newPassword, salt);
    await pool.execute("UPDATE users SET password_hash = ? WHERE user_id = ?", [newHash, req.user.user_id]);

    res.json({ success: true, message: "Đã đổi mật khẩu thành công." });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updateStats = async (req, res) => {
  const { xpGained } = req.body;
  try {
    await pool.execute(
      `UPDATE user_stats 
       SET xp = xp + ?, 
           streak_days = CASE 
             WHEN last_active_date = CURDATE() THEN streak_days 
             WHEN last_active_date = DATE_SUB(CURDATE(), INTERVAL 1 DAY) THEN streak_days + 1 
             WHEN last_active_date IS NULL THEN 1
             ELSE 1 
           END, 
           last_active_date = CURDATE() 
       WHERE user_id = ?`,
       [xpGained || 0, req.user.user_id]
    );

    const [newStats] = await pool.execute("SELECT xp, streak_days FROM user_stats WHERE user_id = ?", [req.user.user_id]);
    res.json({ success: true, data: newStats[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
