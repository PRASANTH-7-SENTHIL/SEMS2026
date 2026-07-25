const db = require('../config/db');

const EmployeeModel = {
  async create(empId, firstName, lastName, email, designation, department, teamName, phone, passwordHash) {
    const sql = `
      INSERT INTO employees (emp_id, first_name, last_name, email, designation, department, team_name, phone, status, password)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?)
    `;
    const res = await db.query(sql, [
      empId,
      firstName,
      lastName,
      email,
      designation,
      department,
      teamName || null,
      phone || '',
      passwordHash || null
    ]);
    return {
      id: res.rows[0]?.id || null,
      emp_id: empId,
      first_name: firstName,
      last_name: lastName,
      email,
      designation,
      department,
      team_name: teamName,
      status: 'Active',
      role: 'EMPLOYEE'
    };
  },

  async getAll() {
    const sql = 'SELECT * FROM employees ORDER BY id ASC';
    const res = await db.query(sql);
    return res.rows;
  },

  async findByEmpId(empId) {
    if (!empId) return null;
    const sql = 'SELECT * FROM employees WHERE LOWER(TRIM(emp_id)) = LOWER(TRIM(?))';
    const res = await db.query(sql, [String(empId)]);
    return res.rows[0] || null;
  },

  async findByEmail(email) {
    if (!email) return null;
    const sql = 'SELECT * FROM employees WHERE LOWER(TRIM(email)) = LOWER(TRIM(?))';
    const res = await db.query(sql, [String(email)]);
    return res.rows[0] || null;
  },

  async findByTeam(teamName) {
    const sql = 'SELECT * FROM employees WHERE team_name = ?';
    const res = await db.query(sql, [teamName]);
    return res.rows;
  },

  async delete(empId) {
    const sql = 'DELETE FROM employees WHERE emp_id = ?';
    return await db.query(sql, [empId]);
  }
};

module.exports = EmployeeModel;
