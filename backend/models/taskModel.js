const db = require('../config/db');

const TaskModel = {
  async create(title, description, assignedTo, assignedBy, status, progress, deadline) {
    const sql = `
      INSERT INTO tasks (title, description, assigned_to, assigned_by, status, progress, deadline)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    const res = await db.query(sql, [
      title,
      description || '',
      assignedTo,
      assignedBy,
      status || 'PENDING',
      progress || 0,
      deadline || null
    ]);
    return {
      id: res.rows[0]?.id || null,
      title,
      description,
      assigned_to: assignedTo,
      assigned_by: assignedBy,
      status: status || 'PENDING',
      progress: progress || 0,
      deadline
    };
  },

  async getAll() {
    const sql = 'SELECT * FROM tasks ORDER BY id ASC';
    const res = await db.query(sql);
    return res.rows;
  },

  async findByAssignee(empId) {
    const sql = 'SELECT * FROM tasks WHERE assigned_to = ?';
    const res = await db.query(sql, [empId]);
    return res.rows;
  },

  async findByAssigner(leadId) {
    const sql = 'SELECT * FROM tasks WHERE assigned_by = ?';
    const res = await db.query(sql, [leadId]);
    return res.rows;
  },

  async updateStatusAndProgress(id, status, progress) {
    const sql = 'UPDATE tasks SET status = ?, progress = ? WHERE id = ?';
    return await db.query(sql, [status, progress, id]);
  }
};

module.exports = TaskModel;
