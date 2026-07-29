const bcrypt = require('bcryptjs');
const TeamModel = require('../models/teamModel');
const LeadModel = require('../models/leadModel');

const TeamController = {
  // Create Team and Team Lead
  async registerTeam(req, res) {
    try {
      const {
        team_name,
        full_name,
        login_id,
        password,
        confirm_password,
        phone,
        email,
        department,
        status
      } = req.body;

      // 1. Check all required fields
      if (!team_name || !full_name || !login_id || !password || !confirm_password || !email || !department) {
        return res.status(400).json({ error: 'All fields marked as required are mandatory.' });
      }

      // 2. Validate Password matches Confirm Password
      if (password !== confirm_password) {
        return res.status(400).json({ error: 'Password and Confirm Password must match.' });
      }

      // Check if Team Lead or Email exists
      let existingLead = await LeadModel.findByLoginId(login_id);
      if (!existingLead && email) {
        existingLead = await LeadModel.findByEmail(email);
      }

      const createdByHr = req.user?.email || req.user?.hr_id || req.user?.name || req.body.created_by_hr || 'HR Admin';
      const passwordHash = await bcrypt.hash(password, 10);

      // Auto check/insert department
      const db = require('../config/db');
      const deptCheck = await db.query('SELECT * FROM departments WHERE LOWER(name) = LOWER(?)', [department]);
      if (deptCheck.rows.length === 0) {
        await db.query('INSERT INTO departments (name, description) VALUES (?, ?)', [
          department,
          `${department} department operations across Innovtrix.`
        ]);
      }

      let team = await TeamModel.findByName(team_name);
      if (!team) {
        team = await TeamModel.create(
          team_name,
          department,
          `Team managed by Lead ${full_name}`,
          createdByHr
        );
      }

      if (existingLead) {
        // Update existing lead credentials & team assignment
        await LeadModel.updatePassword(existingLead.id, passwordHash);
        existingLead.team_name = team_name;
        existingLead.full_name = full_name;
        existingLead.password = password;
        existingLead.created_by_hr = createdByHr;

        return res.status(200).json({
          message: 'Team Lead account updated successfully.',
          team,
          teamLead: existingLead
        });
      }

      // Generate unique Team Lead ID (TL0001, TL0002, etc.)
      const allLeads = await LeadModel.getAll();
      let nextNum = 1;
      if (allLeads.length > 0) {
        const lastLead = allLeads[allLeads.length - 1];
        if (lastLead.team_lead_id && lastLead.team_lead_id.startsWith('TL')) {
          const numPart = parseInt(lastLead.team_lead_id.replace('TL', ''), 10);
          if (!isNaN(numPart)) {
            nextNum = numPart + 1;
          }
        }
      }
      const teamLeadId = `TL${String(nextNum).padStart(4, '0')}`;

      // Save new Team Lead credentials
      const teamLead = await LeadModel.create(
        teamLeadId,
        team_name,
        full_name,
        email,
        phone,
        login_id,
        passwordHash,
        status || 'Active',
        createdByHr
      );
      teamLead.password = password;

      return res.status(201).json({
        message: 'Team and Team Lead account created successfully.',
        team,
        teamLead
      });

    } catch (error) {
      console.error('Register team error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  // Get all teams
  async getAllTeams(req, res) {
    try {
      const hrUser = req.user?.role === 'HR' ? req.user : null;
      const teams = await TeamModel.getAll(hrUser);
      return res.status(200).json({ teams });
    } catch (error) {
      console.error('Get all teams error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  // Delete team
  async deleteTeam(req, res) {
    try {
      const id = req.params.id || req.query.id;
      if (!id) {
        return res.status(400).json({ error: 'Team ID is required.' });
      }

      const db = require('../config/db');

      // Fetch team details first by team_id or team_name
      let team = await TeamModel.findById(id);
      if (!team) {
        team = await TeamModel.findByName(id);
      }

      if (team) {
        // Delete team lead by matching team_name
        await db.query('DELETE FROM team_leads WHERE LOWER(team_name) = LOWER(?)', [team.team_name]);
        // Update employees
        await db.query('UPDATE employees SET team_name = NULL WHERE LOWER(team_name) = LOWER(?)', [team.team_name]);
        // Delete team
        await TeamModel.delete(team.team_id || id);
        // Log to deleted_logs
        await db.query(
          'INSERT INTO deleted_logs (item_type, deleted_id, name, deleted_by, reason) VALUES (?, ?, ?, ?, ?)',
          ['TEAM', `TEAM-${team.team_id || id}`, `${team.team_name} (${team.department})`, req.user?.name || 'HR Admin', 'Team and Lead Completely Deleted']
        );
      } else {
        await TeamModel.delete(id);
        await db.query('DELETE FROM team_leads WHERE id = ? OR team_lead_id = ?', [id, id]);
        await db.query(
          'INSERT INTO deleted_logs (item_type, deleted_id, name, deleted_by, reason) VALUES (?, ?, ?, ?, ?)',
          ['TEAM', `TEAM-${id}`, `Team ID ${id}`, req.user?.name || 'HR Admin', 'Team Deleted']
        );
      }

      return res.status(200).json({ message: 'Team and associated Team Lead completely deleted.' });
    } catch (error) {
      console.error('Delete team error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
};

module.exports = TeamController;
