const db = require('../config/db');

const LeaveModel = {
  async create(employeeId, type, startDate, endDate, reason, status = 'PENDING') {
    const sql = `
      INSERT INTO leave_requests (employee_id, type, start_date, end_date, reason, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const res = await db.query(sql, [employeeId, type, startDate, endDate, reason || '', status]);
    return {
      id: res.rows[0]?.id || null,
      employee_id: employeeId,
      type,
      start_date: startDate,
      end_date: endDate,
      reason,
      status
    };
  },

  async getAll() {
    const sql = 'SELECT * FROM leave_requests ORDER BY id DESC';
    const res = await db.query(sql);
    return res.rows;
  },

  async findByEmployeeId(employeeId) {
    const sql = 'SELECT * FROM leave_requests WHERE employee_id = ? ORDER BY id DESC';
    const res = await db.query(sql, [employeeId]);
    return res.rows;
  },

  async updateStatus(id, status, approvedBy) {
    const sql = 'UPDATE leave_requests SET status = ?, approved_by = ? WHERE id = ?';
    return await db.query(sql, [status, approvedBy, id]);
  }
};

module.exports = LeaveModel;
