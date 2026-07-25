const db = require('../config/db');

const HRModel = {
  async findByEmailOrId(loginValue) {
    const sql = 'SELECT * FROM hr_users WHERE hr_id = ? OR email = ?';
    const res = await db.query(sql, [loginValue, loginValue]);
    return res.rows[0] || null;
  },

  async findById(id) {
    const sql = 'SELECT * FROM hr_users WHERE id = ?';
    const res = await db.query(sql, [id]);
    return res.rows[0] || null;
  },

  async getAll() {
    const sql = 'SELECT * FROM hr_users';
    const res = await db.query(sql);
    return res.rows;
  }
};

module.exports = HRModel;
