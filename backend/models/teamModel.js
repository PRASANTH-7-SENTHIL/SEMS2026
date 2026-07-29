const db = require('../config/db');

const TeamModel = {
  async create(name, department, description, createdByHr) {
    const sql = 'INSERT INTO teams (team_name, department, description, created_by_hr) VALUES (?, ?, ?, ?)';
    const res = await db.query(sql, [name, department, description, createdByHr]);
    // For auto-increment compatibility in both mock and real db
    const team_id = res.rows[0]?.team_id || res.rows[0]?.id || null;
    return { team_id, team_name: name, department, description, created_by_hr: createdByHr };
  },

  async getAll(createdByHr = null) {
    let sql = `
      SELECT 
        t.team_id AS id,
        t.team_name AS name,
        t.department AS department_name,
        t.created_by_hr,
        tl.full_name AS lead_full_name,
        tl.team_lead_id AS lead_id
      FROM teams t
      LEFT JOIN team_leads tl ON LOWER(t.team_name) = LOWER(tl.team_name)
    `;
    const params = [];
    if (createdByHr) {
      const email = String(createdByHr.email || createdByHr || '');
      const hrId = String(createdByHr.hr_id || createdByHr.id || createdByHr || '');
      const name = String(createdByHr.name || createdByHr || '');
      sql += ' WHERE (t.created_by_hr IS NULL OR LOWER(t.created_by_hr) = "hr admin" OR LOWER(t.created_by_hr) = "system" OR LOWER(t.created_by_hr) = LOWER(?) OR LOWER(t.created_by_hr) = LOWER(?) OR LOWER(t.created_by_hr) = LOWER(?))';
      params.push(email, hrId, name);
    }
    sql += ' ORDER BY t.team_id ASC';
    const res = await db.query(sql, params);
    return res.rows;
  },

  async findByName(name) {
    const sql = 'SELECT * FROM teams WHERE LOWER(team_name) = LOWER(?)';
    const res = await db.query(sql, [name]);
    return res.rows[0] || null;
  },

  async findById(teamId) {
    const sql = 'SELECT * FROM teams WHERE team_id = ?';
    const res = await db.query(sql, [teamId]);
    return res.rows[0] || null;
  },

  async delete(teamId) {
    const sql = 'DELETE FROM teams WHERE team_id = ?';
    return await db.query(sql, [teamId]);
  }
};

module.exports = TeamModel;
