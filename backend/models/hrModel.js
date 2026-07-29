const db = require('../config/db');

const HRModel = {
  async findByEmailOrId(loginValue) {
    if (!loginValue) return null;
    const val = String(loginValue).trim().toLowerCase();
    const sql = 'SELECT * FROM hr_users WHERE LOWER(TRIM(hr_id)) = ? OR LOWER(TRIM(email)) = ?';
    const res = await db.query(sql, [val, val]);
    return res.rows[0] || null;
  },

  async findById(id) {
    if (!id) return null;
    const val = String(id).trim().toLowerCase();
    const sql = 'SELECT * FROM hr_users WHERE id = ? OR LOWER(TRIM(hr_id)) = ? OR LOWER(TRIM(email)) = ?';
    const res = await db.query(sql, [id, val, val]);
    return res.rows[0] || null;
  },

  async getAll() {
    const sql = 'SELECT * FROM hr_users';
    const res = await db.query(sql);
    return res.rows;
  }
};

module.exports = HRModel;
