const bcrypt = require('bcryptjs');
const EmployeeModel = require('../models/employeeModel');

const EmployeeController = {
  async registerEmployee(req, res) {
    try {
      const { name, first_name, last_name, email, designation, department, team_name, phone, password } = req.body;

      // Extract names
      let fName = first_name || '';
      let lName = last_name || '';
      if (name && !fName) {
        const parts = name.trim().split(/\s+/);
        fName = parts[0];
        lName = parts.slice(1).join(' ') || 'Employee';
      }

      if (!fName || !email) {
        return res.status(400).json({ error: 'Name and email are required fields.' });
      }

      // Check unique email
      const existingEmail = await EmployeeModel.findByEmail(email);
      if (existingEmail) {
        return res.status(400).json({ error: 'Employee Email already exists. Please choose a unique email.' });
      }

      // Hash password if provided, or default to a preset password
      const plainPassword = password || '@emp10000';
      const passwordHash = await bcrypt.hash(plainPassword, 10);

      // Generate unique employee ID (EMP0001, EMP0002, etc.)
      const allEmps = await EmployeeModel.getAll();
      let nextNum = 1;
      if (allEmps.length > 0) {
        const lastEmp = allEmps[allEmps.length - 1];
        if (lastEmp.emp_id && lastEmp.emp_id.startsWith('EMP')) {
          const numPart = parseInt(lastEmp.emp_id.replace('EMP', ''), 10);
          if (!isNaN(numPart)) {
            nextNum = numPart + 1;
          }
        }
      }
      const empId = `EMP${String(nextNum).padStart(4, '0')}`;

      // Determine team name from Team Lead profile or request
      let targetTeamName = team_name || req.user?.team_name || null;
      if (req.user && (req.user.role === 'TEAM_LEAD' || req.user.role === 'LEAD')) {
        const LeadModel = require('../models/leadModel');
        const leadId = req.user.team_lead_id || req.user.id;
        let lead = await LeadModel.findByTeamLeadId(leadId);
        if (!lead && req.user.email) {
          lead = await LeadModel.findByEmail(req.user.email);
        }
        if (lead && lead.team_name) {
          targetTeamName = lead.team_name;
        }
      }

      const employee = await EmployeeModel.create(
        empId,
        fName,
        lName,
        email,
        designation || 'Software Engineer',
        department || 'Engineering',
        targetTeamName || null,
        phone || '',
        passwordHash
      );

      return res.status(201).json({
        message: 'Employee registered successfully',
        employee,
        generated: {
          empId: employee.emp_id,
          emp_id: employee.emp_id,
          first_name: employee.first_name || fName,
          last_name: employee.last_name || lName,
          email: employee.email,
          password: plainPassword
        }
      });

    } catch (error) {
      console.error('Register employee error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async getAllEmployees(req, res) {
    try {
      let employees = await EmployeeModel.getAll();
      if (req.user && req.user.role === 'HR') {
        const TeamModel = require('../models/teamModel');
        const hrTeams = await TeamModel.getAll(req.user);
        const hrTeamNames = new Set(hrTeams.map(t => (t.name || '').toLowerCase()));
        employees = employees.filter(e => !e.team_name || hrTeamNames.has(e.team_name.toLowerCase()));
      } else if (req.user && (req.user.role === 'TEAM_LEAD' || req.user.role === 'LEAD')) {
        const leadId = req.user.team_lead_id || req.user.id;
        let teamName = req.user.team_name;
        const LeadModel = require('../models/leadModel');
        let lead = await LeadModel.findByTeamLeadId(leadId);
        if (!lead && req.user.email) {
          lead = await LeadModel.findByEmail(req.user.email);
        }
        if (lead && lead.team_name) {
          teamName = lead.team_name;
        }

        if (teamName || leadId) {
          const tNameLower = (teamName || '').toLowerCase();
          const lIdLower = (leadId || '').toLowerCase();
          employees = employees.filter(e => {
            if (!e.team_name) return false;
            const empTeamLower = e.team_name.toLowerCase();
            return (tNameLower && empTeamLower === tNameLower) || (lIdLower && empTeamLower === lIdLower);
          });
        }
      }
      return res.status(200).json({ employees });
    } catch (error) {
      console.error('Get all employees error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  },

  async deleteEmployee(req, res) {
    try {
      const { id } = req.params; // empId
      await EmployeeModel.delete(id);
      return res.status(200).json({ message: 'Employee deleted successfully' });
    } catch (error) {
      console.error('Delete employee error:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  }
};

module.exports = EmployeeController;
