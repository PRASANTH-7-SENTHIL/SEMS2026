const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { isCloudinaryConfigured, uploadDataUri } = require('../config/cloudinary');
const {
  authenticateJWT,
  authorizeRole,
  enforceOwnership,
} = require('../middleware/authMiddleware');

const router = express.Router();

// Helper to ensure department exists in either JSON or MySQL mode
async function ensureDepartment(hrId, name, description = null) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw Object.assign(new Error('Department name is required.'), { statusCode: 400 });

  if (db.isJsonMode()) {
    const s = db.getJsonStore();
    let dept = s.departments.find(
      (d) => d.hr_id === hrId && d.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (!dept) {
      dept = {
        id: db.nextAutoId(s.departments),
        hr_id: hrId,
        name: cleanName,
        description: description || `${cleanName} department`,
        created_at: new Date().toISOString(),
      };
      s.departments.push(dept);
      db.saveJsonStore();
    }
    return dept;
  }

  const rows = await db.query(
    'SELECT id, name, description, created_at FROM departments WHERE hr_id = ? AND LOWER(name) = LOWER(?) LIMIT 1',
    [hrId, cleanName]
  );
  if (rows.length > 0) return rows[0];
  const ins = await db.query(
    'INSERT INTO departments (hr_id, name, description) VALUES (?, ?, ?)',
    [hrId, cleanName, description || `${cleanName} department`]
  );
  const [created] = await db.query(
    'SELECT id, name, description, created_at FROM departments WHERE id = ? AND hr_id = ?',
    [ins.insertId, hrId]
  );
  return created;
}

// ------------------------------------------------------------------
// DEPARTMENTS (/api/departments)
// ------------------------------------------------------------------
router.get('/departments', authenticateJWT, authorizeRole('HR'), enforceOwnership, async (req, res) => {
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const departments = s.departments
        .filter((d) => d.hr_id === req.scope.hrId)
        .map((d) => ({
          ...d,
          team_count: s.teams.filter((t) => Number(t.department_id) === Number(d.id)).length,
        }));
      return res.status(200).json({ departments });
    }
    const departments = await db.query(
      'SELECT id, name, description, created_at FROM departments WHERE hr_id = ? ORDER BY name ASC',
      [req.scope.hrId]
    );
    return res.status(200).json({ departments });
  } catch (err) {
    console.error('[compat/departments GET]', err.message);
    return res.status(500).json({ error: 'Failed to load departments.' });
  }
});

router.post('/departments', authenticateJWT, authorizeRole('HR'), enforceOwnership, async (req, res) => {
  try {
    const dept = await ensureDepartment(req.scope.hrId, req.body?.name, req.body?.description);
    return res.status(201).json({ department: dept });
  } catch (err) {
    return res.status(err.statusCode || 500).json({ error: err.message || 'Failed to create department.' });
  }
});

async function handleDeleteDepartment(req, res) {
  const id = Number(req.params.id || req.query.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid department ID.' });
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const before = s.departments.length;
      s.departments = s.departments.filter((d) => !(Number(d.id) === id && d.hr_id === req.scope.hrId));
      db.saveJsonStore();
      if (s.departments.length === before) return res.status(404).json({ error: 'Department not found.' });
      return res.status(200).json({ message: 'Department deleted.' });
    }
    const r = await db.query('DELETE FROM departments WHERE id = ? AND hr_id = ?', [id, req.scope.hrId]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Department not found.' });
    return res.status(200).json({ message: 'Department deleted.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete department.' });
  }
}
router.delete('/departments/:id', authenticateJWT, authorizeRole('HR'), enforceOwnership, handleDeleteDepartment);
router.delete('/departments', authenticateJWT, authorizeRole('HR'), enforceOwnership, handleDeleteDepartment);

// ------------------------------------------------------------------
// TEAMS & UNIFIED TEAM + TEAM LEAD REGISTRATION (/api/teams/*)
// ------------------------------------------------------------------
router.get('/teams', authenticateJWT, authorizeRole('HR'), enforceOwnership, async (req, res) => {
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const teams = s.teams
        .filter((t) => t.hr_id === req.scope.hrId)
        .map((t) => {
          const dept = s.departments.find((d) => Number(d.id) === Number(t.department_id)) || {};
          const tl = s.team_leads.find((l) => Number(l.team_id) === Number(t.id));
          return {
            id: t.id,
            team_id: t.id,
            name: t.name,
            team_name: t.name,
            department_id: t.department_id,
            department_name: dept.name || '',
            department: dept.name || '',
            lead_id: tl?.team_lead_id || null,
            lead_full_name: tl?.full_name || null,
            team_lead_id: tl?.team_lead_id || null,
            team_lead_name: tl?.full_name || null,
            created_by_hr: t.hr_id,
            created_at: t.created_at,
          };
        });
      return res.status(200).json({ teams });
    }
    const teams = await db.query(
      `SELECT t.id, t.id AS team_id, t.name, t.name AS team_name,
              t.department_id, d.name AS department_name, d.name AS department,
              tl.team_lead_id AS lead_id, tl.full_name AS lead_full_name,
              tl.team_lead_id, tl.full_name AS team_lead_name, t.created_at
       FROM teams t
       INNER JOIN departments d ON d.id = t.department_id
       LEFT JOIN team_leads tl ON tl.team_id = t.id
       WHERE t.hr_id = ?
       ORDER BY t.name ASC`,
      [req.scope.hrId]
    );
    return res.status(200).json({ teams });
  } catch (err) {
    console.error('[compat/teams GET]', err.message);
    return res.status(500).json({ error: 'Failed to load teams.' });
  }
});

router.post('/teams/register', authenticateJWT, authorizeRole('HR'), enforceOwnership, async (req, res) => {
  try {
    const teamName = String(req.body?.team_name || '').trim();
    const fullName = String(req.body?.full_name || '').trim();
    const email = String(req.body?.email || req.body?.login_id || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim() || null;
    const password = String(req.body?.password || '');
    const confirmPassword = String(req.body?.confirm_password ?? password);
    const departmentName = String(req.body?.department || '').trim();

    if (!teamName || !fullName || !email || !password || !departmentName) {
      return res.status(400).json({ error: 'Team name, lead name, department, email, and password are required.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ error: 'Password and confirm password must match.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const hrId = req.scope.hrId;

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      if (s.team_leads.some((l) => l.email.toLowerCase() === email)) {
        return res.status(409).json({ error: 'A Team Lead with this email already exists.' });
      }
      if (s.teams.some((t) => t.hr_id === hrId && t.name.toLowerCase() === teamName.toLowerCase())) {
        return res.status(409).json({ error: 'A team with this name already exists in your organization.' });
      }

      const dept = await ensureDepartment(hrId, departmentName);
      const team = {
        id: db.nextAutoId(s.teams),
        hr_id: hrId,
        department_id: dept.id,
        name: teamName,
        description: `Team led by ${fullName}`,
        created_at: new Date().toISOString(),
      };
      s.teams.push(team);

      const teamLeadId = await db.getNextSequenceId(null, 'team_lead', 'TL', 4);
      const teamLead = {
        id: db.nextAutoId(s.team_leads),
        team_lead_id: teamLeadId,
        hr_id: hrId,
        team_id: team.id,
        team_name: team.name,
        full_name: fullName,
        email,
        login_id: email,
        phone,
        password_hash: passwordHash,
        role: 'TEAM_LEAD',
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
      };
      s.team_leads.push(teamLead);
      db.saveJsonStore();

      await db.createNotification(null, {
        hrId,
        recipientRole: 'TEAM_LEAD',
        recipientId: teamLeadId,
        title: 'Team Lead Account Created',
        message: `You lead ${teamName}. Login ID: ${email} or ${teamLeadId}.`,
        category: 'ACCOUNT',
      });

      const safeLead = { ...teamLead };
      delete safeLead.password_hash;
      return res.status(201).json({
        message: 'Team and Team Lead registered successfully.',
        team: { ...team, team_id: team.id, team_name: team.name, department_name: dept.name },
        teamLead: safeLead,
      });
    }

    // Real MySQL transactional path
    const result = await db.withTransaction(async (conn) => {
      const [deptRows] = await conn.execute(
        'SELECT id, name FROM departments WHERE hr_id = ? AND LOWER(name) = LOWER(?) LIMIT 1',
        [hrId, departmentName]
      );
      let deptId;
      let deptLabel = departmentName;
      if (deptRows.length > 0) {
        deptId = deptRows[0].id;
        deptLabel = deptRows[0].name;
      } else {
        const [deptIns] = await conn.execute(
          'INSERT INTO departments (hr_id, name, description) VALUES (?, ?, ?)',
          [hrId, departmentName, `${departmentName} department`]
        );
        deptId = deptIns.insertId;
      }

      const [teamIns] = await conn.execute(
        'INSERT INTO teams (hr_id, department_id, name, description) VALUES (?, ?, ?, ?)',
        [hrId, deptId, teamName, `Team led by ${fullName}`]
      );
      const teamId = teamIns.insertId;
      const teamLeadId = await db.getNextSequenceId(conn, 'team_lead', 'TL', 4);

      await conn.execute(
        `INSERT INTO team_leads (team_lead_id, hr_id, team_id, full_name, email, phone, password_hash, role, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'TEAM_LEAD', 'ACTIVE')`,
        [teamLeadId, hrId, teamId, fullName, email, phone, passwordHash]
      );

      return {
        team: { id: teamId, team_id: teamId, name: teamName, team_name: teamName, department_name: deptLabel },
        teamLead: { team_lead_id: teamLeadId, team_id: teamId, team_name: teamName, full_name: fullName, email, login_id: email, phone, role: 'TEAM_LEAD', status: 'ACTIVE' },
      };
    });

    return res.status(201).json({ message: 'Team and Team Lead registered successfully.', ...result });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Team name or Team Lead email already exists.' });
    }
    console.error('[compat/teams/register]', err.message);
    return res.status(500).json({ error: 'Failed to register team & team lead.' });
  }
});

async function handleDeleteTeam(req, res) {
  const id = Number(req.params.id || req.query.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid team ID.' });
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const target = s.teams.find((t) => Number(t.id) === id && t.hr_id === req.scope.hrId);
      if (!target) return res.status(404).json({ error: 'Team not found.' });
      s.teams = s.teams.filter((t) => Number(t.id) !== id);
      s.team_leads = s.team_leads.filter((l) => Number(l.team_id) !== id);
      db.saveJsonStore();
      return res.status(200).json({ message: 'Team and associated Team Lead deleted.' });
    }
    const r = await db.query('DELETE FROM teams WHERE id = ? AND hr_id = ?', [id, req.scope.hrId]);
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Team not found.' });
    return res.status(200).json({ message: 'Team deleted.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete team.' });
  }
}
router.delete('/teams/:id', authenticateJWT, authorizeRole('HR'), enforceOwnership, handleDeleteTeam);
router.delete('/teams', authenticateJWT, authorizeRole('HR'), enforceOwnership, handleDeleteTeam);

// ------------------------------------------------------------------
// TEAM LEADS (/api/team-leads)
// ------------------------------------------------------------------
router.get('/team-leads', authenticateJWT, authorizeRole('HR'), enforceOwnership, async (req, res) => {
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const leads = s.team_leads
        .filter((l) => l.hr_id === req.scope.hrId)
        .map((l) => {
          const team = s.teams.find((t) => Number(t.id) === Number(l.team_id)) || {};
          const safe = { ...l };
          delete safe.password_hash;
          return { ...safe, team_name: team.name || '', login_id: l.email };
        });
      return res.status(200).json({ leads });
    }
    const leads = await db.query(
      `SELECT tl.team_lead_id, tl.full_name, tl.email, tl.email AS login_id, tl.phone, tl.status, tl.team_id,
              t.name AS team_name, d.name AS department_name, tl.created_at
       FROM team_leads tl
       INNER JOIN teams t ON t.id = tl.team_id
       INNER JOIN departments d ON d.id = t.department_id
       WHERE tl.hr_id = ?
       ORDER BY tl.team_lead_id ASC`,
      [req.scope.hrId]
    );
    return res.status(200).json({ leads });
  } catch (err) {
    console.error('[compat/team-leads GET]', err.message);
    return res.status(500).json({ error: 'Failed to load team leads.' });
  }
});

async function handleDeleteLead(req, res) {
  const id = String(req.params.id || req.query.id || '').trim();
  if (!id) return res.status(400).json({ error: 'Team Lead ID is required.' });
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const before = s.team_leads.length;
      s.team_leads = s.team_leads.filter(
        (l) => !(l.hr_id === req.scope.hrId && (l.team_lead_id.toUpperCase() === id.toUpperCase() || String(l.id) === id))
      );
      db.saveJsonStore();
      if (s.team_leads.length === before) return res.status(404).json({ error: 'Team Lead not found.' });
      return res.status(200).json({ message: 'Team Lead deleted.' });
    }
    const r = await db.query(
      'DELETE FROM team_leads WHERE hr_id = ? AND (UPPER(team_lead_id) = UPPER(?) OR id = ?)',
      [req.scope.hrId, id, id]
    );
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Team Lead not found.' });
    return res.status(200).json({ message: 'Team Lead deleted.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete team lead.' });
  }
}
router.delete('/team-leads/:id', authenticateJWT, authorizeRole('HR'), enforceOwnership, handleDeleteLead);
router.delete('/team-leads', authenticateJWT, authorizeRole('HR'), enforceOwnership, handleDeleteLead);

// ------------------------------------------------------------------
// READ-ONLY COMPAT ENDPOINTS (Employees, Tasks, Announcements, Logs)
// ------------------------------------------------------------------
router.get('/employees', authenticateJWT, authorizeRole('HR', 'TEAM_LEAD'), enforceOwnership, async (req, res) => {
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const list = s.employees
        .filter((e) => e.hr_id === req.scope.hrId && (req.user.role === 'HR' || Number(e.team_id) === Number(req.scope.teamId)))
        .map((e) => {
          const team = s.teams.find((t) => Number(t.id) === Number(e.team_id)) || {};
          const safe = { ...e };
          delete safe.password_hash;
          return { ...safe, emp_id: e.employee_id, team_name: team.name || '' };
        });
      return res.status(200).json({ employees: list });
    }
    const employees = req.user.role === 'HR'
      ? await db.query('SELECT employee_id, employee_id AS emp_id, first_name, last_name, email, designation, status, team_id FROM employees WHERE hr_id = ?', [req.scope.hrId])
      : await db.query('SELECT employee_id, employee_id AS emp_id, first_name, last_name, email, designation, status, team_id FROM employees WHERE hr_id = ? AND team_id = ?', [req.scope.hrId, req.scope.teamId]);
    return res.status(200).json({ employees });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load employees.' });
  }
});

// ONLY Team Leads can create Employees (HR gets 403 Forbidden)
router.post('/employees', authenticateJWT, authorizeRole('TEAM_LEAD'), enforceOwnership, async (req, res) => {
  try {
    const rawName = String(req.body?.name || '').trim();
    const parts = rawName ? rawName.split(/\s+/) : [];
    const firstName = String(req.body?.first_name || parts[0] || '').trim();
    const lastName = String(req.body?.last_name ?? parts.slice(1).join(' ')).trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim() || null;
    const designation = String(req.body?.designation || 'Software Engineer').trim();
    const password = String(req.body?.password || '');

    if (!firstName || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    // Derive ownership strictly from authenticated Team Lead record (never trust req.body)
    const { hrId, teamId, teamLeadId } = req.scope;
    const passwordHash = await bcrypt.hash(password, 10);

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      if (s.employees.some((e) => e.email.toLowerCase() === email)) {
        return res.status(409).json({ error: 'An employee with this email already exists.' });
      }

      const employeeId = await db.getNextSequenceId(null, 'employee', 'EMP', 4);
      const employee = {
        id: db.nextAutoId(s.employees),
        employee_id: employeeId,
        emp_id: employeeId,
        hr_id: hrId,
        team_id: teamId,
        team_lead_id: teamLeadId,
        team_name: req.user.team_name || '',
        first_name: firstName,
        last_name: lastName,
        email,
        phone,
        designation,
        password_hash: passwordHash,
        role: 'EMPLOYEE',
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
      };
      s.employees.push(employee);
      db.saveJsonStore();

      await db.createNotification(null, {
        hrId,
        recipientRole: 'EMPLOYEE',
        recipientId: employeeId,
        title: 'Welcome to SEMS',
        message: `Account created by Team Lead ${req.user.full_name}. Login ID: ${employeeId}.`,
        category: 'ACCOUNT',
      });

      const safeEmp = { ...employee };
      delete safeEmp.password_hash;
      return res.status(201).json({
        message: 'Employee registered successfully.',
        employee: safeEmp,
        generated: {
          empId: employeeId,
          emp_id: employeeId,
          employee_id: employeeId,
          first_name: firstName,
          last_name: lastName,
          name: `${firstName} ${lastName}`.trim(),
          email,
          designation,
        },
      });
    }

    // Real MySQL transactional path
    const employee = await db.withTransaction(async (conn) => {
      const employeeId = await db.getNextSequenceId(conn, 'employee', 'EMP', 4);
      await conn.execute(
        `INSERT INTO employees
           (employee_id, hr_id, team_id, team_lead_id, first_name, last_name, email, phone, designation, password_hash, role, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EMPLOYEE', 'ACTIVE')`,
        [employeeId, hrId, teamId, teamLeadId, firstName, lastName, email, phone, designation, passwordHash]
      );
      await db.createNotification(conn, {
        hrId,
        recipientRole: 'EMPLOYEE',
        recipientId: employeeId,
        title: 'Welcome to SEMS',
        message: `Account created by Team Lead ${req.user.full_name}. Login ID: ${employeeId}.`,
        category: 'ACCOUNT',
      });
      return {
        employee_id: employeeId,
        emp_id: employeeId,
        first_name: firstName,
        last_name: lastName,
        email,
        phone,
        designation,
        team_id: teamId,
        team_lead_id: teamLeadId,
        team_name: req.user.team_name || '',
        status: 'ACTIVE',
      };
    });

    return res.status(201).json({
      message: 'Employee registered successfully.',
      employee,
      generated: {
        empId: employee.employee_id,
        emp_id: employee.employee_id,
        employee_id: employee.employee_id,
        first_name: firstName,
        last_name: lastName,
        name: `${firstName} ${lastName}`.trim(),
        email,
        designation,
      },
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An employee with this email already exists.' });
    }
    console.error('[compat/employees POST]', err.message);
    return res.status(500).json({ error: 'Failed to create employee account.' });
  }
});

// Reset employee password (strictly TEAM_LEAD owning the employee)
router.patch('/employees/:employeeId/password', authenticateJWT, authorizeRole('TEAM_LEAD'), enforceOwnership, async (req, res) => {
  try {
    const employeeId = String(req.params.employeeId || '').trim().toUpperCase();
    const newPassword = String(req.body?.password || '');

    if (!employeeId || newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const emp = s.employees.find(
        (e) =>
          e.employee_id.toUpperCase() === employeeId &&
          e.hr_id === req.scope.hrId &&
          Number(e.team_id) === Number(req.scope.teamId) &&
          e.team_lead_id === req.scope.teamLeadId
      );
      if (!emp) return res.status(404).json({ error: 'Employee not found in your team.' });
      emp.password_hash = passwordHash;
      db.saveJsonStore();
      return res.status(200).json({ message: `Password reset successfully for ${employeeId}.` });
    }

    const r = await db.query(
      'UPDATE employees SET password_hash = ? WHERE UPPER(employee_id) = ? AND hr_id = ? AND team_id = ? AND team_lead_id = ?',
      [passwordHash, employeeId, req.scope.hrId, req.scope.teamId, req.scope.teamLeadId]
    );
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Employee not found in your team.' });
    return res.status(200).json({ message: `Password reset successfully for ${employeeId}.` });
  } catch (err) {
    console.error('[compat/employees password]', err.message);
    return res.status(500).json({ error: 'Failed to reset employee password.' });
  }
});

// Delete employee permanently (strictly TEAM_LEAD owning the employee)
router.delete('/employees/:employeeId', authenticateJWT, authorizeRole('TEAM_LEAD'), enforceOwnership, async (req, res) => {
  try {
    const employeeId = String(req.params.employeeId || '').trim().toUpperCase();
    if (!employeeId) return res.status(400).json({ error: 'Employee ID is required.' });

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const before = s.employees.length;
      s.employees = s.employees.filter(
        (e) =>
          !(
            e.employee_id.toUpperCase() === employeeId &&
            e.hr_id === req.scope.hrId &&
            Number(e.team_id) === Number(req.scope.teamId) &&
            e.team_lead_id === req.scope.teamLeadId
          )
      );
      if (s.employees.length === before) {
        return res.status(404).json({ error: 'Employee not found in your team.' });
      }
      db.saveJsonStore();
      return res.status(200).json({ message: `Employee ${employeeId} permanently deleted.` });
    }

    const r = await db.query(
      'DELETE FROM employees WHERE UPPER(employee_id) = ? AND hr_id = ? AND team_id = ? AND team_lead_id = ?',
      [employeeId, req.scope.hrId, req.scope.teamId, req.scope.teamLeadId]
    );
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Employee not found in your team.' });
    return res.status(200).json({ message: `Employee ${employeeId} permanently deleted.` });
  } catch (err) {
    console.error('[compat/employees DELETE]', err.message);
    return res.status(500).json({ error: 'Failed to delete employee.' });
  }
});

router.get('/tasks', authenticateJWT, authorizeRole('HR', 'TEAM_LEAD', 'EMPLOYEE'), enforceOwnership, async (req, res) => {
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const empById = new Map();
      const empByCode = new Map();
      s.employees.forEach((e) => {
        empById.set(String(e.id), e);
        empByCode.set(String(e.employee_id).toUpperCase(), e);
      });

      const tasks = s.tasks
        .filter((t) => {
          if (t.hr_id !== req.scope.hrId) return false;
          if (req.user.role === 'TEAM_LEAD') {
            return Number(t.team_id) === Number(req.scope.teamId) && t.assigned_by_tl_id === req.scope.teamLeadId;
          }
          if (req.user.role === 'EMPLOYEE') return t.employee_id === req.scope.employeeId;
          return true;
        })
        .map((t) => {
          const emp = empByCode.get(String(t.employee_id || '').toUpperCase()) || empById.get(String(t.assigned_to)) || {};
          return {
            ...t,
            emp_id: t.employee_id,
            assignee_first_name: emp.first_name || '',
            assignee_last_name: emp.last_name || '',
            team_name: emp.team_name || '',
          };
        })
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return res.status(200).json({ tasks });
    }

    let sql = `
      SELECT tk.id, tk.title, tk.description, tk.priority, tk.status, tk.progress, tk.deadline,
             tk.employee_id, tk.employee_id AS emp_id, tk.employee_id AS assigned_to,
             e.first_name AS assignee_first_name, e.last_name AS assignee_last_name,
             t.name AS team_name, tk.created_at, tk.updated_at
      FROM tasks tk
      INNER JOIN employees e ON e.employee_id = tk.employee_id
      INNER JOIN teams t ON t.id = tk.team_id
      WHERE tk.hr_id = ?`;
    const params = [req.scope.hrId];
    if (req.user.role === 'TEAM_LEAD') {
      sql += ' AND tk.team_id = ? AND tk.assigned_by_tl_id = ?';
      params.push(req.scope.teamId, req.scope.teamLeadId);
    } else if (req.user.role === 'EMPLOYEE') {
      sql += ' AND tk.employee_id = ?';
      params.push(req.scope.employeeId);
    }
    sql += ' ORDER BY tk.created_at DESC';
    const tasks = await db.query(sql, params);
    return res.status(200).json({ tasks });
  } catch (err) {
    console.error('[compat/tasks GET]', err.message);
    return res.status(500).json({ error: 'Failed to load tasks.' });
  }
});

// Team Lead assigns a new sprint task to an employee on their team
router.post('/tasks', authenticateJWT, authorizeRole('TEAM_LEAD'), enforceOwnership, async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const rawAssignee = String(req.body?.assigned_to || '').trim();
    const deadline = req.body?.deadline || null;

    if (!title || !rawAssignee) {
      return res.status(400).json({ error: 'Task title and assigned employee are required.' });
    }

    const { hrId, teamId, teamLeadId } = req.scope;

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const emp = s.employees.find(
        (e) =>
          e.hr_id === hrId &&
          Number(e.team_id) === Number(teamId) &&
          e.team_lead_id === teamLeadId &&
          (String(e.id) === rawAssignee || e.employee_id.toUpperCase() === rawAssignee.toUpperCase())
      );
      if (!emp) {
        return res.status(404).json({ error: 'Assigned employee not found in your team.' });
      }

      const task = {
        id: db.nextAutoId(s.tasks),
        hr_id: hrId,
        team_id: teamId,
        assigned_by_tl_id: teamLeadId,
        employee_id: emp.employee_id,
        assigned_to: emp.id,
        title,
        description,
        priority: String(req.body?.priority || 'MEDIUM').toUpperCase(),
        status: 'PENDING',
        progress: 0,
        deadline,
        comments: [],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      s.tasks.push(task);
      db.saveJsonStore();

      await db.createNotification(null, {
        hrId,
        recipientRole: 'EMPLOYEE',
        recipientId: emp.employee_id,
        title: `New Task Assigned: ${title}`,
        message: `Team Lead ${req.user.full_name} assigned you "${title}"${deadline ? ` (due ${deadline})` : ''}.`,
        category: 'TASK',
      });

      return res.status(201).json({
        message: 'Task assigned successfully.',
        task: {
          ...task,
          emp_id: emp.employee_id,
          assignee_first_name: emp.first_name,
          assignee_last_name: emp.last_name,
        },
      });
    }

    // Real MySQL mode
    const empRows = await db.query(
      'SELECT employee_id, first_name, last_name FROM employees WHERE hr_id = ? AND team_id = ? AND (id = ? OR UPPER(employee_id) = UPPER(?)) LIMIT 1',
      [hrId, teamId, rawAssignee, rawAssignee]
    );
    if (empRows.length === 0) return res.status(404).json({ error: 'Employee not found in your team.' });
    const emp = empRows[0];

    let projRows = await db.query('SELECT id FROM projects WHERE hr_id = ? AND team_id = ? ORDER BY id DESC LIMIT 1', [hrId, teamId]);
    let projectId;
    if (projRows.length > 0) {
      projectId = projRows[0].id;
    } else {
      const code = await db.withTransaction((conn) => db.getNextSequenceId(conn, 'project', 'PRJ', 4));
      const pIns = await db.query(
        'INSERT INTO projects (project_code, hr_id, team_id, title, description, status) VALUES (?, ?, ?, ?, ?, ?)',
        [code, hrId, teamId, 'General Sprint Tasks', 'Auto-created project for team sprint tasks', 'ACTIVE']
      );
      projectId = pIns.insertId;
    }

    const ins = await db.query(
      `INSERT INTO tasks (hr_id, project_id, team_id, assigned_by_tl_id, employee_id, title, description, priority, status, progress, deadline)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'TODO', 0, ?)`,
      [hrId, projectId, teamId, teamLeadId, emp.employee_id, title, description || null, 'MEDIUM', deadline]
    );
    await db.createNotification(null, {
      hrId,
      recipientRole: 'EMPLOYEE',
      recipientId: emp.employee_id,
      title: `New Task Assigned: ${title}`,
      message: `Team Lead ${req.user.full_name} assigned you "${title}".`,
      category: 'TASK',
    });
    return res.status(201).json({
      message: 'Task assigned successfully.',
      task: { id: ins.insertId, title, description, employee_id: emp.employee_id, status: 'TODO', progress: 0, deadline },
    });
  } catch (err) {
    console.error('[compat/tasks POST]', err.message);
    return res.status(500).json({ error: 'Failed to assign task.' });
  }
});

// Update task progress / status / review
router.put('/tasks', authenticateJWT, authorizeRole('TEAM_LEAD', 'EMPLOYEE'), enforceOwnership, async (req, res) => {
  try {
    const taskId = Number(req.body?.id);
    const status = req.body?.status ? String(req.body.status).toUpperCase() : null;
    const progress = req.body?.progress !== undefined ? Number(req.body.progress) : null;

    if (!Number.isInteger(taskId)) return res.status(400).json({ error: 'Valid task ID is required.' });

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const task = s.tasks.find((t) => {
        if (Number(t.id) !== taskId || t.hr_id !== req.scope.hrId) return false;
        if (req.user.role === 'TEAM_LEAD') {
          return Number(t.team_id) === Number(req.scope.teamId) && t.assigned_by_tl_id === req.scope.teamLeadId;
        }
        return t.employee_id === req.scope.employeeId;
      });
      if (!task) return res.status(404).json({ error: 'Task not found.' });

      if (status) task.status = status;
      if (progress !== null && !Number.isNaN(progress)) task.progress = Math.max(0, Math.min(100, progress));
      if (status === 'COMPLETED' || status === 'APPROVED') task.progress = 100;
      task.updated_at = new Date().toISOString();
      db.saveJsonStore();

      if (req.user.role === 'EMPLOYEE' && (status === 'REVIEW' || status === 'SUBMITTED')) {
        await db.createNotification(null, {
          hrId: req.scope.hrId,
          recipientRole: 'TEAM_LEAD',
          recipientId: task.assigned_by_tl_id,
          title: `Task Submitted for Review: ${task.title}`,
          message: `${req.user.full_name} submitted "${task.title}" for review.`,
          category: 'TASK',
        });
      } else if (req.user.role === 'TEAM_LEAD' && status) {
        await db.createNotification(null, {
          hrId: req.scope.hrId,
          recipientRole: 'EMPLOYEE',
          recipientId: task.employee_id,
          title: `Task Updated: ${status}`,
          message: `Team Lead ${req.user.full_name} marked "${task.title}" as ${status}.`,
          category: 'TASK',
        });
      }

      return res.status(200).json({ message: 'Task updated.', task });
    }

    const r = await db.query(
      'UPDATE tasks SET status = COALESCE(?, status), progress = COALESCE(?, progress) WHERE id = ? AND hr_id = ?',
      [status, progress, taskId, req.scope.hrId]
    );
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Task not found.' });
    return res.status(200).json({ message: 'Task updated.' });
  } catch (err) {
    console.error('[compat/tasks PUT]', err.message);
    return res.status(500).json({ error: 'Failed to update task.' });
  }
});

router.post('/tasks/comments', authenticateJWT, authorizeRole('TEAM_LEAD', 'EMPLOYEE'), enforceOwnership, async (req, res) => {
  try {
    const taskId = Number(req.body?.task_id);
    const commentText = String(req.body?.comment || '').trim();
    if (!Number.isInteger(taskId) || !commentText) {
      return res.status(400).json({ error: 'Task ID and comment are required.' });
    }

    const firstName = req.user.first_name || req.user.full_name || req.user.email;
    const newComment = {
      id: Date.now(),
      first_name: firstName,
      email: req.user.email,
      author: req.user.full_name || firstName,
      role: req.user.role,
      comment: commentText,
      created_at: new Date().toISOString(),
    };

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const task = s.tasks.find((t) => Number(t.id) === taskId && t.hr_id === req.scope.hrId);
      if (!task) return res.status(404).json({ error: 'Task not found.' });
      if (!Array.isArray(task.comments)) task.comments = [];
      newComment.id = task.comments.length + 1;
      task.comments.push(newComment);
      task.updated_at = new Date().toISOString();
      db.saveJsonStore();

      // Notify the counterpart (TL when employee updates, Employee when TL comments)
      if (req.user.role === 'EMPLOYEE' && task.assigned_by_tl_id) {
        await db.createNotification(null, {
          hrId: req.scope.hrId,
          recipientRole: 'TEAM_LEAD',
          recipientId: task.assigned_by_tl_id,
          title: `Task Update: ${task.title}`,
          message: `${firstName}: ${commentText}`,
          category: 'TASK',
        });
      } else if (req.user.role === 'TEAM_LEAD' && task.employee_id) {
        await db.createNotification(null, {
          hrId: req.scope.hrId,
          recipientRole: 'EMPLOYEE',
          recipientId: task.employee_id,
          title: `Review Comment: ${task.title}`,
          message: `${firstName}: ${commentText}`,
          category: 'TASK',
        });
      }
    }

    return res.status(201).json({ message: 'Comment added.', comment: newComment });
  } catch (err) {
    console.error('[compat/tasks/comments POST]', err.message);
    return res.status(500).json({ error: 'Failed to add comment.' });
  }
});

router.post('/tasks/files', authenticateJWT, authorizeRole('EMPLOYEE', 'TEAM_LEAD'), enforceOwnership, async (req, res) => {
  try {
    const taskId = Number(req.body?.taskId || req.body?.task_id);
    const fileName = String(req.body?.fileName || req.body?.file_name || 'attachment').trim();
    const mimeType = String(req.body?.mimeType || req.body?.mime_type || 'application/octet-stream').trim();
    const dataUri = String(req.body?.dataUri || '');

    if (!Number.isInteger(taskId) || !dataUri.startsWith('data:')) {
      return res.status(400).json({ error: 'Valid task ID and file data are required.' });
    }

    let fileUrl = '';
    if (isCloudinaryConfigured()) {
      try {
        const up = await uploadDataUri(dataUri, { folder: `sems/${req.scope.hrId}/task-${taskId}` });
        fileUrl = up.url;
      } catch (cloudErr) {
        console.warn('[compat/tasks/files] Cloudinary failed, saving locally:', cloudErr.message);
      }
    }

    if (!fileUrl) {
      const match = dataUri.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) return res.status(400).json({ error: 'Invalid base64 file encoding.' });
      const buffer = Buffer.from(match[2], 'base64');
      const uploadsDir = path.join(__dirname, '../../public/uploads');
      if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
      const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const uniqueName = `task${taskId}_${Date.now()}_${safeName}`;
      fs.writeFileSync(path.join(uploadsDir, uniqueName), buffer);
      fileUrl = `/uploads/${uniqueName}`;
    }

    const attachment = {
      id: Date.now(),
      file_name: fileName,
      file_url: fileUrl,
      mime_type: mimeType,
      uploaded_by: req.user.first_name || req.user.full_name || req.user.email,
      role: req.user.role,
      created_at: new Date().toISOString(),
    };

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const task = s.tasks.find((t) => {
        if (Number(t.id) !== taskId || t.hr_id !== req.scope.hrId) return false;
        if (req.user.role === 'EMPLOYEE') return t.employee_id === req.scope.employeeId;
        return Number(t.team_id) === Number(req.scope.teamId);
      });
      if (!task) return res.status(404).json({ error: 'Task not found.' });
      if (!Array.isArray(task.attachments)) task.attachments = [];
      attachment.id = task.attachments.length + 1;
      task.attachments.unshift(attachment);
      task.updated_at = new Date().toISOString();
      db.saveJsonStore();

      if (req.user.role === 'EMPLOYEE' && task.assigned_by_tl_id) {
        await db.createNotification(null, {
          hrId: req.scope.hrId,
          recipientRole: 'TEAM_LEAD',
          recipientId: task.assigned_by_tl_id,
          title: `File Attached: ${task.title}`,
          message: `${attachment.uploaded_by} attached "${fileName}".`,
          category: 'TASK',
        });
      }
    }

    return res.status(201).json({ message: 'File attached successfully.', file: attachment });
  } catch (err) {
    console.error('[compat/tasks/files POST]', err.message);
    return res.status(500).json({ error: 'Failed to upload file attachment.' });
  }
});

router.get('/announcements', authenticateJWT, enforceOwnership, (req, res) => {
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      if (!Array.isArray(s.announcements)) s.announcements = [];
      const announcements = s.announcements
        .filter((a) => {
          const role = String(a.target_role || 'ALL').toUpperCase();
          // Overall Company Broadcast -> visible to ALL Employees, Team Leads, and HRs
          if (role === 'ALL' || role === 'OVERALL') return true;
          if (req.user.role === 'HR') {
            return a.hr_id === req.scope.hrId;
          }
          if (req.user.role === 'TEAM_LEAD') {
            if (a.hr_id !== req.scope.hrId) return false;
            if (role !== 'TEAM_LEAD' && role !== 'LEAD') return false;
            return !a.target_id || String(a.target_id).toUpperCase() === String(req.scope.teamLeadId).toUpperCase();
          }
          if (req.user.role === 'EMPLOYEE') {
            if (a.hr_id !== req.scope.hrId) return false;
            return role === 'EMPLOYEE';
          }
          return false;
        })
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return res.status(200).json({ announcements });
    }
    return res.status(200).json({ announcements: [] });
  } catch (err) {
    console.error('[compat/announcements GET]', err.message);
    return res.status(500).json({ error: 'Failed to load announcements.' });
  }
});

router.post('/announcements', authenticateJWT, authorizeRole('HR'), enforceOwnership, async (req, res) => {
  try {
    const title = String(req.body?.title || 'HR Announcement').trim();
    const content = String(req.body?.content || req.body?.message || '').trim();
    const rawRole = String(req.body?.target_role || 'ALL').toUpperCase();
    const targetRole = rawRole === 'OVERALL' ? 'ALL' : rawRole === 'LEAD' ? 'TEAM_LEAD' : rawRole;
    const targetId = req.body?.target_id ? String(req.body.target_id).trim() : null;
    const targetLabel = req.body?.target_label ? String(req.body.target_label).trim() : null;
    const fileName = req.body?.fileName ? String(req.body.fileName).trim() : null;
    const mimeType = req.body?.mimeType ? String(req.body.mimeType).trim() : null;
    const dataUri = req.body?.dataUri ? String(req.body.dataUri) : '';

    if (!content) {
      return res.status(400).json({ error: 'Announcement message is required.' });
    }

    let fileUrl = null;
    if (dataUri && dataUri.startsWith('data:')) {
      if (isCloudinaryConfigured()) {
        try {
          const up = await uploadDataUri(dataUri, { folder: `sems/${req.scope.hrId}/announcements` });
          fileUrl = up.url;
        } catch (cloudErr) {
          console.warn('[compat/announcements] Cloudinary failed, saving locally:', cloudErr.message);
        }
      }
      if (!fileUrl) {
        const match = dataUri.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          const buffer = Buffer.from(match[2], 'base64');
          const uploadsDir = path.join(__dirname, '../../public/uploads');
          if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
          const safeName = (fileName || 'attachment').replace(/[^a-zA-Z0-9._-]/g, '_');
          const uniqueName = `ann_${Date.now()}_${safeName}`;
          fs.writeFileSync(path.join(uploadsDir, uniqueName), buffer);
          fileUrl = `/uploads/${uniqueName}`;
        }
      }
    }

    const announcement = {
      id: Date.now(),
      hr_id: req.scope.hrId,
      title,
      content,
      target_role: targetRole,
      target_id: targetId,
      target_label: targetLabel || (targetRole === 'ALL' ? 'Overall (All HR, TL & Employees)' : targetRole === 'EMPLOYEE' ? 'All Employees (Under HR)' : 'Team Lead'),
      file_url: fileUrl,
      file_name: fileName,
      mime_type: mimeType,
      created_by: req.user.full_name || req.user.hr_id,
      created_at: new Date().toISOString(),
    };

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      if (!Array.isArray(s.announcements)) s.announcements = [];
      announcement.id = db.nextAutoId(s.announcements);
      s.announcements.unshift(announcement);
      db.saveJsonStore();

      // Send targeted notifications
      if (targetRole === 'ALL') {
        for (const hr of s.hr_accounts.filter((h) => h.status === 'ACTIVE')) {
          await db.createNotification(null, { hrId: hr.hr_id, recipientRole: 'HR', recipientId: hr.hr_id, title, message: content, category: 'SYSTEM' });
        }
        for (const tl of s.team_leads) {
          await db.createNotification(null, { hrId: tl.hr_id, recipientRole: 'TEAM_LEAD', recipientId: tl.team_lead_id, title, message: content, category: 'SYSTEM' });
        }
        for (const emp of s.employees) {
          await db.createNotification(null, { hrId: emp.hr_id, recipientRole: 'EMPLOYEE', recipientId: emp.employee_id, title, message: content, category: 'SYSTEM' });
        }
      } else if (targetRole === 'TEAM_LEAD') {
        const recipients = targetId
          ? s.team_leads.filter((tl) => tl.hr_id === req.scope.hrId && tl.team_lead_id.toUpperCase() === targetId.toUpperCase())
          : s.team_leads.filter((tl) => tl.hr_id === req.scope.hrId);
        for (const tl of recipients) {
          await db.createNotification(null, { hrId: tl.hr_id, recipientRole: 'TEAM_LEAD', recipientId: tl.team_lead_id, title, message: content, category: 'SYSTEM' });
        }
      } else if (targetRole === 'EMPLOYEE') {
        for (const emp of s.employees.filter((e) => e.hr_id === req.scope.hrId)) {
          await db.createNotification(null, { hrId: emp.hr_id, recipientRole: 'EMPLOYEE', recipientId: emp.employee_id, title, message: content, category: 'SYSTEM' });
        }
      }
    }

    return res.status(201).json({ message: 'Announcement published successfully.', announcement });
  } catch (err) {
    console.error('[compat/announcements POST]', err.message);
    return res.status(500).json({ error: 'Failed to publish announcement.' });
  }
});

router.delete('/announcements/:id', authenticateJWT, authorizeRole('HR'), enforceOwnership, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid announcement ID.' });
  if (db.isJsonMode()) {
    const s = db.getJsonStore();
    if (!Array.isArray(s.announcements)) s.announcements = [];
    const before = s.announcements.length;
    s.announcements = s.announcements.filter((a) => !(Number(a.id) === id && a.hr_id === req.scope.hrId));
    if (s.announcements.length === before) return res.status(404).json({ error: 'Announcement not found.' });
    db.saveJsonStore();
  }
  return res.status(200).json({ message: 'Announcement deleted.' });
});

router.get('/deleted-logs', authenticateJWT, authorizeRole('HR'), enforceOwnership, (_req, res) => {
  return res.status(200).json({ logs: [] });
});

function calcLeaveDays(startDate, endDate) {
  if (!startDate || !endDate) return 1;
  const s = new Date(startDate);
  const e = new Date(endDate);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  const diff = Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return Math.max(1, diff);
}

function normalizeLeaveType(raw) {
  const v = String(raw || 'CASUAL').toUpperCase();
  if (v.includes('SICK') || v.includes('MED')) return 'SICK';
  if (v.includes('ANNUAL') || v.includes('VAC')) return 'ANNUAL';
  if (v.includes('UNPAID')) return 'UNPAID';
  if (v.includes('CASUAL')) return 'CASUAL';
  return 'OTHER';
}

function enrichLeaves(leavesList, employeesList) {
  const byEmp = new Map();
  employeesList.forEach((e) => {
    byEmp.set(e.employee_id, e);
  });

  // Compute approved days per employee & per employee+month (YYYY-MM)
  const totalByEmp = {};
  const monthlyByEmp = {};
  leavesList.forEach((l) => {
    if (String(l.status || '').toUpperCase() !== 'APPROVED') return;
    const days = calcLeaveDays(l.start_date, l.end_date);
    totalByEmp[l.employee_id] = (totalByEmp[l.employee_id] || 0) + days;
    const monthKey = `${l.employee_id}::${String(l.start_date || '').slice(0, 7)}`;
    monthlyByEmp[monthKey] = (monthlyByEmp[monthKey] || 0) + days;
  });

  return leavesList.map((l) => {
    const emp = byEmp.get(l.employee_id) || {};
    const monthKey = `${l.employee_id}::${String(l.start_date || '').slice(0, 7)}`;
    const days = calcLeaveDays(l.start_date, l.end_date);
    return {
      ...l,
      type: l.type || l.leave_type,
      leave_type: l.leave_type || l.type,
      first_name: emp.first_name || l.first_name || '',
      last_name: emp.last_name || l.last_name || '',
      emp_id: l.employee_id,
      days,
      monthly_leave_taken: monthlyByEmp[monthKey] || 0,
      total_leave_taken: totalByEmp[l.employee_id] || 0,
    };
  });
}

router.get('/leaves', authenticateJWT, enforceOwnership, async (req, res) => {
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const filtered = s.leave_requests
        .filter((l) => {
          if (l.hr_id !== req.scope.hrId) return false;
          if (req.user.role === 'TEAM_LEAD') {
            return Number(l.team_id) === Number(req.scope.teamId) && l.team_lead_id === req.scope.teamLeadId;
          }
          if (req.user.role === 'EMPLOYEE') return l.employee_id === req.scope.employeeId;
          return true;
        })
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return res.status(200).json({ leaves: enrichLeaves(filtered, s.employees) });
    }

    let sql = `
      SELECT l.id, l.hr_id, l.team_id, l.employee_id, e.first_name, e.last_name,
             l.leave_type, l.leave_type AS type, l.start_date, l.end_date, l.reason,
             l.status, l.reviewed_by, l.reviewer_role, l.review_comment, l.reviewed_at, l.created_at
      FROM leave_requests l
      INNER JOIN employees e ON e.employee_id = l.employee_id
      WHERE l.hr_id = ?`;
    const params = [req.scope.hrId];
    if (req.user.role === 'TEAM_LEAD') {
      sql += ' AND l.team_id = ? AND e.team_lead_id = ?';
      params.push(req.scope.teamId, req.scope.teamLeadId);
    } else if (req.user.role === 'EMPLOYEE') {
      sql += ' AND l.employee_id = ?';
      params.push(req.scope.employeeId);
    }
    sql += ' ORDER BY l.created_at DESC';
    const rows = await db.query(sql, params);
    return res.status(200).json({ leaves: enrichLeaves(rows, rows) });
  } catch (err) {
    console.error('[compat/leaves GET]', err.message);
    return res.status(500).json({ error: 'Failed to load leave requests.' });
  }
});

// Employee raises a leave request -> routed strictly to their creating Team Lead
router.post('/leaves', authenticateJWT, authorizeRole('EMPLOYEE'), enforceOwnership, async (req, res) => {
  try {
    const rawType = req.body?.leave_type || req.body?.type || 'CASUAL';
    const leaveType = normalizeLeaveType(rawType);
    const startDate = String(req.body?.start_date || '').trim();
    const endDate = String(req.body?.end_date || '').trim();
    const reason = String(req.body?.reason || '').trim();

    if (!startDate || !endDate || !reason) {
      return res.status(400).json({ error: 'Start date, end date, and reason are required.' });
    }
    if (endDate < startDate) {
      return res.status(400).json({ error: 'End date cannot be before start date.' });
    }

    const { hrId, teamId, employeeId } = req.scope;
    const teamLeadId = req.user.team_lead_id;
    const days = calcLeaveDays(startDate, endDate);

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const leave = {
        id: db.nextAutoId(s.leave_requests),
        hr_id: hrId,
        team_id: teamId,
        team_lead_id: teamLeadId,
        employee_id: employeeId,
        leave_type: leaveType,
        type: String(rawType),
        start_date: startDate,
        end_date: endDate,
        days,
        reason,
        status: 'PENDING',
        reviewed_by: null,
        reviewer_role: null,
        review_comment: null,
        reviewed_at: null,
        created_at: new Date().toISOString(),
      };
      s.leave_requests.push(leave);
      db.saveJsonStore();

      await db.createNotification(null, {
        hrId,
        recipientRole: 'TEAM_LEAD',
        recipientId: teamLeadId,
        title: `Leave Request from ${req.user.full_name} (${employeeId})`,
        message: `${req.user.full_name} requested ${leave.type} leave (${days} day(s)) from ${startDate} to ${endDate}. Reason: ${reason}`,
        category: 'LEAVE',
      });

      return res.status(201).json({
        message: 'Leave request sent to your Team Lead.',
        leave,
      });
    }

    const ins = await db.query(
      `INSERT INTO leave_requests (hr_id, team_id, employee_id, leave_type, start_date, end_date, reason, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [hrId, teamId, employeeId, leaveType, startDate, endDate, reason]
    );
    await db.createNotification(null, {
      hrId,
      recipientRole: 'TEAM_LEAD',
      recipientId: teamLeadId,
      title: `Leave Request from ${req.user.full_name} (${employeeId})`,
      message: `${req.user.full_name} requested ${leaveType} leave (${days} day(s)) from ${startDate} to ${endDate}.`,
      category: 'LEAVE',
    });
    return res.status(201).json({
      message: 'Leave request sent to your Team Lead.',
      leave: { id: ins.insertId, employee_id: employeeId, leave_type: leaveType, type: String(rawType), start_date: startDate, end_date: endDate, days, reason, status: 'PENDING' },
    });
  } catch (err) {
    console.error('[compat/leaves POST]', err.message);
    return res.status(500).json({ error: 'Failed to submit leave request.' });
  }
});

// Team Lead (or HR) approves / rejects leave request
async function handleUpdateLeave(req, res) {
  try {
    const leaveId = Number(req.params.id || req.body?.id);
    const status = String(req.body?.status || '').toUpperCase();
    const comment = String(req.body?.review_comment || '').trim() || null;

    if (!Number.isInteger(leaveId) || !['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Valid leave ID and status (APPROVED or REJECTED) are required.' });
    }

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const leave = s.leave_requests.find((l) => {
        if (Number(l.id) !== leaveId || l.hr_id !== req.scope.hrId) return false;
        if (req.user.role === 'TEAM_LEAD') {
          return Number(l.team_id) === Number(req.scope.teamId) && l.team_lead_id === req.scope.teamLeadId;
        }
        return true;
      });
      if (!leave) return res.status(404).json({ error: 'Leave request not found in your team.' });

      leave.status = status;
      leave.reviewed_by = req.user.id;
      leave.reviewer_role = req.user.role;
      leave.review_comment = comment;
      leave.reviewed_at = new Date().toISOString();
      db.saveJsonStore();

      await db.createNotification(null, {
        hrId: req.scope.hrId,
        recipientRole: 'EMPLOYEE',
        recipientId: leave.employee_id,
        title: `Leave Request ${status}`,
        message: `Your leave (${leave.start_date} to ${leave.end_date}) was ${status.toLowerCase()} by ${req.user.full_name}.`,
        category: 'LEAVE',
      });

      return res.status(200).json({ message: `Leave request ${status.toLowerCase()}.`, leave });
    }

    let where = 'WHERE id = ? AND hr_id = ?';
    const selectParams = [leaveId, req.scope.hrId];
    if (req.user.role === 'TEAM_LEAD') {
      where += ' AND team_id = ?';
      selectParams.push(req.scope.teamId);
    }
    const rows = await db.query(`SELECT id, employee_id, start_date, end_date FROM leave_requests ${where} LIMIT 1`, selectParams);
    if (rows.length === 0) return res.status(404).json({ error: 'Leave request not found.' });

    await db.query(
      `UPDATE leave_requests SET status = ?, reviewed_by = ?, reviewer_role = ?, review_comment = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [status, req.user.id, req.user.role, comment, leaveId]
    );
    await db.createNotification(null, {
      hrId: req.scope.hrId,
      recipientRole: 'EMPLOYEE',
      recipientId: rows[0].employee_id,
      title: `Leave Request ${status}`,
      message: `Your leave (${rows[0].start_date} to ${rows[0].end_date}) was ${status.toLowerCase()} by ${req.user.full_name}.`,
      category: 'LEAVE',
    });
    return res.status(200).json({ message: `Leave request ${status.toLowerCase()}.` });
  } catch (err) {
    console.error('[compat/leaves PUT]', err.message);
    return res.status(500).json({ error: 'Failed to update leave request.' });
  }
}

router.put('/leaves', authenticateJWT, authorizeRole('TEAM_LEAD', 'HR'), enforceOwnership, handleUpdateLeave);
router.patch('/leaves/:id', authenticateJWT, authorizeRole('TEAM_LEAD', 'HR'), enforceOwnership, handleUpdateLeave);

router.get('/attendance', authenticateJWT, enforceOwnership, async (req, res) => {
  try {
    const todayStr = new Date().toISOString().slice(0, 10);

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      const scopedEmployees = s.employees.filter((e) => {
        if (e.hr_id !== req.scope.hrId) return false;
        if (req.user.role === 'TEAM_LEAD') {
          return Number(e.team_id) === Number(req.scope.teamId) && e.team_lead_id === req.scope.teamLeadId;
        }
        if (req.user.role === 'EMPLOYEE') return e.employee_id === req.scope.employeeId;
        return true;
      });
      const empMap = new Map(scopedEmployees.map((e) => [e.employee_id, e]));

      const realLogs = s.attendance_logs
        .filter((a) => empMap.has(a.employee_id))
        .map((a) => {
          const emp = empMap.get(a.employee_id) || {};
          return {
            ...a,
            date: a.work_date || a.date,
            work_date: a.work_date || a.date,
            first_name: emp.first_name || '',
            last_name: emp.last_name || '',
            emp_id: a.employee_id,
            team_name: emp.team_name || '',
          };
        });

      // Any scoped employee who did NOT click Active today is automatically marked as LEAVE DAY
      const checkedInToday = new Set(
        realLogs.filter((l) => String(l.work_date).slice(0, 10) === todayStr).map((l) => l.employee_id)
      );
      const leaveDayRows = scopedEmployees
        .filter((e) => !checkedInToday.has(e.employee_id))
        .map((e) => ({
          id: `leave-${e.employee_id}-${todayStr}`,
          hr_id: e.hr_id,
          team_id: e.team_id,
          team_lead_id: e.team_lead_id,
          employee_id: e.employee_id,
          emp_id: e.employee_id,
          first_name: e.first_name,
          last_name: e.last_name,
          team_name: e.team_name || '',
          work_date: todayStr,
          date: todayStr,
          check_in: null,
          check_out: null,
          working_hours: null,
          status: 'LEAVE',
          is_leave_day: true,
        }));

      const combined = [...realLogs, ...leaveDayRows].sort((a, b) =>
        String(b.work_date).localeCompare(String(a.work_date))
      );
      return res.status(200).json({ attendance: combined });
    }

    // Real MySQL mode
    let sql = `
      SELECT a.id, a.hr_id, a.team_id, a.employee_id, a.employee_id AS emp_id,
             e.first_name, e.last_name, t.name AS team_name,
             a.work_date, a.work_date AS date, a.check_in, a.check_out, a.working_hours, a.status
      FROM attendance_logs a
      INNER JOIN employees e ON e.employee_id = a.employee_id
      INNER JOIN teams t ON t.id = a.team_id
      WHERE a.hr_id = ?`;
    const params = [req.scope.hrId];
    if (req.user.role === 'TEAM_LEAD') {
      sql += ' AND a.team_id = ? AND e.team_lead_id = ?';
      params.push(req.scope.teamId, req.scope.teamLeadId);
    } else if (req.user.role === 'EMPLOYEE') {
      sql += ' AND a.employee_id = ?';
      params.push(req.scope.employeeId);
    }
    sql += ' ORDER BY a.work_date DESC, a.check_in DESC';
    const rows = await db.query(sql, params);
    return res.status(200).json({ attendance: rows });
  } catch (err) {
    console.error('[compat/attendance GET]', err.message);
    return res.status(500).json({ error: 'Failed to load attendance logs.' });
  }
});

// Employee toggles Active (Check In) / Inactive (Check Out) -> saved with date & time in backend DB
router.post('/attendance', authenticateJWT, authorizeRole('EMPLOYEE'), enforceOwnership, async (req, res) => {
  try {
    const rawAction = String(req.body?.action || '').toLowerCase();
    const isStart = rawAction === 'active' || rawAction === 'check_in';
    const isEnd = rawAction === 'inactive' || rawAction === 'check_out';

    if (!isStart && !isEnd) {
      return res.status(400).json({ error: 'Invalid action. Use "active" (check_in) or "inactive" (check_out).' });
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const todayStr = nowIso.slice(0, 10);
    const { hrId, teamId, employeeId } = req.scope;
    const teamLeadId = req.user.team_lead_id;

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      let record = s.attendance_logs.find(
        (a) => a.employee_id === employeeId && String(a.work_date).slice(0, 10) === todayStr
      );

      if (isStart) {
        if (record) {
          return res.status(409).json({ error: 'You are already marked Active for today.' });
        }
        record = {
          id: db.nextAutoId(s.attendance_logs),
          hr_id: hrId,
          team_id: teamId,
          team_lead_id: teamLeadId,
          employee_id: employeeId,
          work_date: todayStr,
          date: todayStr,
          check_in: nowIso,
          check_out: null,
          working_hours: null,
          status: 'ACTIVE',
          created_at: nowIso,
        };
        s.attendance_logs.push(record);
        db.saveJsonStore();

        await db.createNotification(null, {
          hrId,
          recipientRole: 'TEAM_LEAD',
          recipientId: teamLeadId,
          title: `Employee Active: ${req.user.full_name}`,
          message: `${req.user.full_name} (${employeeId}) marked Active on ${todayStr} at ${now.toLocaleTimeString()}.`,
          category: 'ATTENDANCE',
        });

        return res.status(201).json({ message: 'Attendance marked Active.', attendance: record });
      }

      // isEnd -> Inactive (Check Out)
      if (!record) {
        return res.status(404).json({ error: 'Please click Active first before turning Inactive.' });
      }
      if (record.check_out) {
        return res.status(409).json({ error: 'Today\'s shift is already completed.' });
      }
      const hours = Math.max(0, Number(((now.getTime() - new Date(record.check_in).getTime()) / 3600000).toFixed(2)));
      record.check_out = nowIso;
      record.working_hours = hours;
      record.status = 'COMPLETED';
      db.saveJsonStore();

      await db.createNotification(null, {
        hrId,
        recipientRole: 'TEAM_LEAD',
        recipientId: teamLeadId,
        title: `Employee Inactive: ${req.user.full_name}`,
        message: `${req.user.full_name} (${employeeId}) turned Inactive after ${hours} hrs.`,
        category: 'ATTENDANCE',
      });

      return res.status(200).json({ message: `Attendance turned Inactive (${hours} hrs).`, attendance: record });
    }

    // Real MySQL mode
    const timeStr = now.toTimeString().slice(0, 8);
    if (isStart) {
      await db.query(
        'INSERT INTO attendance_logs (hr_id, team_id, employee_id, work_date, check_in, status) VALUES (?, ?, ?, ?, ?, ?)',
        [hrId, teamId, employeeId, todayStr, timeStr, 'PRESENT']
      );
      return res.status(201).json({ message: 'Attendance marked Active.' });
    }
    const rows = await db.query(
      'SELECT id, check_in, check_out FROM attendance_logs WHERE employee_id = ? AND work_date = ? LIMIT 1',
      [employeeId, todayStr]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Please click Active first.' });
    if (rows[0].check_out) return res.status(409).json({ error: 'Already marked Inactive today.' });
    const [inH, inM, inS] = String(rows[0].check_in).split(':').map(Number);
    const hours = Math.max(0, Number((((now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()) - (inH * 3600 + inM * 60 + (inS || 0))) / 3600).toFixed(2)));
    await db.query('UPDATE attendance_logs SET check_out = ?, working_hours = ? WHERE id = ?', [timeStr, hours, rows[0].id]);
    return res.status(200).json({ message: `Attendance turned Inactive (${hours} hrs).` });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Already marked Active today.' });
    console.error('[compat/attendance POST]', err.message);
    return res.status(500).json({ error: 'Failed to update attendance.' });
  }
});

router.get('/chat', authenticateJWT, authorizeRole('TEAM_LEAD', 'EMPLOYEE'), enforceOwnership, (req, res) => {
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      if (!Array.isArray(s.chat_messages)) s.chat_messages = [];
      const messages = s.chat_messages
        .filter((m) => m.hr_id === req.scope.hrId && Number(m.team_id) === Number(req.scope.teamId))
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      return res.status(200).json({ messages });
    }
    return res.status(200).json({ messages: [] });
  } catch (err) {
    console.error('[compat/chat GET]', err.message);
    return res.status(500).json({ error: 'Failed to load chat messages.' });
  }
});

router.post('/chat', authenticateJWT, authorizeRole('TEAM_LEAD', 'EMPLOYEE'), enforceOwnership, (req, res) => {
  try {
    const text = String(req.body?.message || '').trim();
    if (!text) {
      return res.status(400).json({ error: 'Message cannot be empty.' });
    }

    const firstName = req.user.first_name || req.user.full_name || req.user.email;
    const chat = {
      id: Date.now(),
      hr_id: req.scope.hrId,
      team_id: req.scope.teamId,
      sender_id: req.user.id,
      first_name: firstName,
      email: req.user.email,
      role: req.user.role,
      message: text,
      created_at: new Date().toISOString(),
    };

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      if (!Array.isArray(s.chat_messages)) s.chat_messages = [];
      chat.id = s.chat_messages.length + 1;
      s.chat_messages.push(chat);
      db.saveJsonStore();
    }

    return res.status(201).json({ message: 'Sent', chat });
  } catch (err) {
    console.error('[compat/chat POST]', err.message);
    return res.status(500).json({ error: 'Failed to send message.' });
  }
});

// Public client inquiry endpoint (anyone on /frontend can submit a direct inquiry)
router.post('/inquiries', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const message = String(req.body?.message || '').trim();

    if (!name || !email || !message) {
      return res.status(400).json({ error: 'Name, email, and message are required.' });
    }
    if (!email.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }

    const inquiry = {
      id: Date.now(),
      name,
      email,
      message,
      status: 'NEW',
      created_at: new Date().toISOString(),
    };

    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      if (!Array.isArray(s.inquiries)) s.inquiries = [];
      inquiry.id = db.nextAutoId(s.inquiries);
      s.inquiries.unshift(inquiry);
      db.saveJsonStore();

      for (const hr of s.hr_accounts.filter((h) => h.status === 'ACTIVE')) {
        await db.createNotification(null, {
          hrId: hr.hr_id,
          recipientRole: 'HR',
          recipientId: hr.hr_id,
          title: `Direct Inquiry from ${name}`,
          message: `${email}: ${message}`,
          category: 'SYSTEM',
        });
      }
    }

    return res.status(201).json({ message: 'Inquiry sent successfully.', inquiry });
  } catch (err) {
    console.error('[compat/inquiries POST]', err.message);
    return res.status(500).json({ error: 'Failed to submit inquiry.' });
  }
});

// HR views all client inquiries
router.get('/inquiries', authenticateJWT, authorizeRole('HR'), enforceOwnership, (_req, res) => {
  try {
    if (db.isJsonMode()) {
      const s = db.getJsonStore();
      if (!Array.isArray(s.inquiries)) s.inquiries = [];
      const inquiries = [...s.inquiries].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return res.status(200).json({ inquiries });
    }
    return res.status(200).json({ inquiries: [] });
  } catch (err) {
    console.error('[compat/inquiries GET]', err.message);
    return res.status(500).json({ error: 'Failed to load inquiries.' });
  }
});

router.patch('/inquiries/:id', authenticateJWT, authorizeRole('HR'), enforceOwnership, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || 'READ').toUpperCase();
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid inquiry ID.' });
  if (db.isJsonMode()) {
    const s = db.getJsonStore();
    if (!Array.isArray(s.inquiries)) s.inquiries = [];
    const target = s.inquiries.find((i) => Number(i.id) === id);
    if (!target) return res.status(404).json({ error: 'Inquiry not found.' });
    target.status = status;
    db.saveJsonStore();
    return res.status(200).json({ message: 'Inquiry updated.', inquiry: target });
  }
  return res.status(200).json({ message: 'Inquiry updated.' });
});

router.delete('/inquiries/:id', authenticateJWT, authorizeRole('HR'), enforceOwnership, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid inquiry ID.' });
  if (db.isJsonMode()) {
    const s = db.getJsonStore();
    if (!Array.isArray(s.inquiries)) s.inquiries = [];
    const before = s.inquiries.length;
    s.inquiries = s.inquiries.filter((i) => Number(i.id) !== id);
    if (s.inquiries.length === before) return res.status(404).json({ error: 'Inquiry not found.' });
    db.saveJsonStore();
  }
  return res.status(200).json({ message: 'Inquiry deleted.' });
});

module.exports = router;
