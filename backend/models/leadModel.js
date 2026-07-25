const db = require('../config/db');

const LeadModel = {
  async create(teamLeadId, teamName, fullName, email, phone, loginId, passwordHash, status, createdByHr) {
    const sql = `
      INSERT INTO team_leads (team_lead_id, team_name, full_name, email, phone, login_id, password, role, status, created_by_hr)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'TEAM_LEAD', ?, ?)
    `;
    const res = await db.query(sql, [
      teamLeadId,
      teamName,
      fullName,
      email,
      phone || '',
      loginId,
      passwordHash,
      status || 'Active',
      createdByHr
    ]);
    return {
      id: res.rows[0]?.id || null,
      team_lead_id: teamLeadId,
      team_name: teamName,
      full_name: fullName,
      email,
      phone,
      login_id: loginId,
      role: 'TEAM_LEAD',
      status: status || 'Active'
    };
  },

  async findByLoginId(loginId) {
    const sql = 'SELECT * FROM team_leads WHERE login_id = ?';
    const res = await db.query(sql, [loginId]);
    return res.rows[0] || null;
  },

  async findByEmail(email) {
    const sql = 'SELECT * FROM team_leads WHERE email = ?';
    const res = await db.query(sql, [email]);
    return res.rows[0] || null;
  },

  async findByTeamLeadId(teamLeadId) {
    const sql = 'SELECT * FROM team_leads WHERE team_lead_id = ?';
    const res = await db.query(sql, [teamLeadId]);
    return res.rows[0] || null;
  },

  async getAll(createdByHr = null) {
    let sql = 'SELECT * FROM team_leads';
    const params = [];
    if (createdByHr) {
      const email = String(createdByHr.email || createdByHr || '');
      const hrId = String(createdByHr.hr_id || createdByHr.id || createdByHr || '');
      const name = String(createdByHr.name || createdByHr || '');
      sql += ' WHERE (created_by_hr IS NULL OR LOWER(created_by_hr) = "hr admin" OR LOWER(created_by_hr) = LOWER(?) OR LOWER(created_by_hr) = LOWER(?) OR LOWER(created_by_hr) = LOWER(?))';
      params.push(email, hrId, name);
    }
    sql += ' ORDER BY id ASC';
    const res = await db.query(sql, params);
    return res.rows;
  },

  async updatePassword(id, passwordHash) {
    const sql = 'UPDATE team_leads SET password = ? WHERE id = ?';
    return await db.query(sql, [passwordHash, id]);
  },

  async resetPassword(teamLeadId, passwordHash) {
    const sql = 'UPDATE team_leads SET password = ? WHERE team_lead_id = ?';
    return await db.query(sql, [passwordHash, teamLeadId]);
  },

  async deleteByTeamLeadId(teamLeadId) {
    const lead = await this.findByTeamLeadId(teamLeadId);
    const sql = 'DELETE FROM team_leads WHERE team_lead_id = ? OR id = ?';
    const res = await db.query(sql, [teamLeadId, teamLeadId]);
    if (lead) {
      await db.query(
        'INSERT INTO deleted_logs (item_type, deleted_id, name, deleted_by, reason) VALUES (?, ?, ?, ?, ?)',
        ['TEAM_LEAD', lead.team_lead_id || teamLeadId, `${lead.full_name} (${lead.team_name})`, lead.created_by_hr || 'HR Admin', 'Team Lead Account Deleted']
      );
    }
    return res;
  }
};

module.exports = LeadModel;
