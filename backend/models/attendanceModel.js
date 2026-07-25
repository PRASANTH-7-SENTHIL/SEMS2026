const db = require('../config/db');

const AttendanceModel = {
  async create(employeeId, date, checkIn, checkOut, workingHours, status) {
    const sql = `
      INSERT INTO attendance (employee_id, date, check_in, check_out, working_hours, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    const res = await db.query(sql, [
      employeeId,
      date,
      checkIn,
      checkOut || null,
      workingHours || null,
      status || 'PRESENT'
    ]);
    return {
      id: res.rows[0]?.id || null,
      employee_id: employeeId,
      date,
      check_in: checkIn,
      check_out: checkOut,
      working_hours: workingHours,
      status: status || 'PRESENT'
    };
  },

  async getAll() {
    const sql = 'SELECT * FROM attendance ORDER BY id DESC';
    const res = await db.query(sql);
    return res.rows;
  },

  async findByEmployeeId(employeeId) {
    const sql = 'SELECT * FROM attendance WHERE employee_id = ? ORDER BY date DESC';
    const res = await db.query(sql, [employeeId]);
    return res.rows;
  }
};

module.exports = AttendanceModel;
