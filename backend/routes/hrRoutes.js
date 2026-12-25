const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const {
  authenticateJWT,
  authorizeRole,
  enforceOwnership,
} = require('../middleware/authMiddleware');

const router = express.Router();

// Mandatory RBAC + ownership middleware chain for ALL HR endpoints
router.use(authenticateJWT, authorizeRole('HR'), enforceOwnership);

// Explicit block: HR CANNOT directly create employee accounts
router.post('/employees', (_req, res) => {
  return res.status(403).json({
    error: 'Forbidden. Only Team Leads can create Employee accounts under their own team.',
  });
});

// ------------------------------------------------------------------
// HR Overview & Real-Time Analytics (for KPI cards + Recharts)
// ------------------------------------------------------------------
router.get('/overview', async (req, res) => {
  const { hrId } = req.scope;
  try {
    const [summary] = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM departments WHERE hr_id = ?) AS departments,
         (SELECT COUNT(*) FROM teams WHERE hr_id = ?) AS teams,
         (SELECT COUNT(*) FROM team_leads WHERE hr_id = ? AND status = 'ACTIVE') AS active_team_leads,
         (SELECT COUNT(*) FROM employees WHERE hr_id = ? AND status = 'ACTIVE') AS active_employees,
         (SELECT COUNT(*) FROM projects WHERE hr_id = ?) AS projects,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ?) AS tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND status = 'APPROVED') AS approved_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND status = 'SUBMITTED') AS submitted_tasks,
         (SELECT COUNT(*) FROM leave_requests WHERE hr_id = ? AND status = 'PENDING') AS pending_leaves`,
      [hrId, hrId, hrId, hrId, hrId, hrId, hrId, hrId, hrId]
    );

    const taskStatusBreakdown = await db.query(
      `SELECT status, COUNT(*) AS count
       FROM tasks
       WHERE hr_id = ?
       GROUP BY status`,
      [hrId]
    );

    const teamProgress = await db.query(
      `SELECT
         t.id AS team_id,
         t.name AS team_name,
         d.name AS department_name,
         COUNT(DISTINCT e.employee_id) AS employee_count,
         COUNT(DISTINCT p.id) AS project_count,
         COUNT(DISTINCT tk.id) AS total_tasks,
         COUNT(DISTINCT CASE WHEN tk.status = 'APPROVED' THEN tk.id END) AS approved_tasks
       FROM teams t
       INNER JOIN departments d ON d.id = t.department_id
       LEFT JOIN employees e ON e.team_id = t.id AND e.status = 'ACTIVE'
       LEFT JOIN projects p ON p.team_id = t.id
       LEFT JOIN tasks tk ON tk.team_id = t.id
       WHERE t.hr_id = ?
       GROUP BY t.id, t.name, d.name
       ORDER BY t.name ASC`,
      [hrId]
    );

    const totalTasks = Number(summary.tasks || 0);
    const approvedTasks = Number(summary.approved_tasks || 0);
    const completionRate = totalTasks > 0 ? Math.round((approvedTasks / totalTasks) * 100) : 0;

    return res.status(200).json({
      summary: {
        departments: Number(summary.departments || 0),
        teams: Number(summary.teams || 0),
        active_team_leads: Number(summary.active_team_leads || 0),
        active_employees: Number(summary.active_employees || 0),
        projects: Number(summary.projects || 0),
        tasks: totalTasks,
        approved_tasks: approvedTasks,
        submitted_tasks: Number(summary.submitted_tasks || 0),
        pending_leaves: Number(summary.pending_leaves || 0),
        completion_rate: completionRate,
      },
      taskStatusBreakdown: taskStatusBreakdown.map((r) => ({
        status: r.status,
        count: Number(r.count),
      })),
      teamProgress: teamProgress.map((r) => {
        const tot = Number(r.total_tasks || 0);
        const app = Number(r.approved_tasks || 0);
        return {
          team_id: r.team_id,
          team_name: r.team_name,
          department_name: r.department_name,
          employee_count: Number(r.employee_count || 0),
          project_count: Number(r.project_count || 0),
          total_tasks: tot,
          approved_tasks: app,
          completion_rate: tot > 0 ? Math.round((app / tot) * 100) : 0,
        };
      }),
    });
  } catch (err) {
    console.error('[hr/overview] Error:', err.message);
    return res.status(500).json({ error: 'Failed to load HR overview.' });
  }
});

// ------------------------------------------------------------------
// Departments CRUD (scoped to hr_id)
// ------------------------------------------------------------------
router.get('/departments', async (req, res) => {
  try {
    const departments = await db.query(
      `SELECT d.id, d.name, d.description, d.created_at,
              COUNT(DISTINCT t.id) AS team_count
       FROM departments d
       LEFT JOIN teams t ON t.department_id = d.id AND t.hr_id = d.hr_id
       WHERE d.hr_id = ?
       GROUP BY d.id, d.name, d.description, d.created_at
       ORDER BY d.name ASC`,
      [req.scope.hrId]
    );
    return res.status(200).json({ departments });
  } catch (err) {
    console.error('[hr/departments GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch departments.' });
  }
});

router.post('/departments', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim() || null;

    if (!name) {
      return res.status(400).json({ error: 'Department name is required.' });
    }

    const result = await db.query(
      'INSERT INTO departments (hr_id, name, description) VALUES (?, ?, ?)',
      [req.scope.hrId, name, description]
    );

    const [created] = await db.query(
      'SELECT id, name, description, created_at FROM departments WHERE id = ? AND hr_id = ?',
      [result.insertId, req.scope.hrId]
    );
    return res.status(201).json({ department: created });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A department with this name already exists in your organization.' });
    }
    console.error('[hr/departments POST] Error:', err.message);
    return res.status(500).json({ error: 'Failed to create department.' });
  }
});

router.patch('/departments/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim() || null;
    if (!Number.isInteger(id) || !name) {
      return res.status(400).json({ error: 'Valid department ID and name are required.' });
    }

    const result = await db.query(
      'UPDATE departments SET name = ?, description = ? WHERE id = ? AND hr_id = ?',
      [name, description, id, req.scope.hrId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Department not found.' });
    }
    return res.status(200).json({ message: 'Department updated.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Department name already exists.' });
    }
    console.error('[hr/departments PATCH] Error:', err.message);
    return res.status(500).json({ error: 'Failed to update department.' });
  }
});

router.delete('/departments/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid department ID.' });
    }
    const result = await db.query(
      'DELETE FROM departments WHERE id = ? AND hr_id = ?',
      [id, req.scope.hrId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Department not found.' });
    }
    return res.status(200).json({ message: 'Department deleted.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ error: 'Cannot delete department while teams are assigned to it.' });
    }
    console.error('[hr/departments DELETE] Error:', err.message);
    return res.status(500).json({ error: 'Failed to delete department.' });
  }
});

// ------------------------------------------------------------------
// Teams CRUD (scoped to hr_id)
// ------------------------------------------------------------------
router.get('/teams', async (req, res) => {
  try {
    const teams = await db.query(
      `SELECT t.id, t.name, t.description, t.department_id, d.name AS department_name, t.created_at,
              tl.team_lead_id, tl.full_name AS team_lead_name, tl.email AS team_lead_email, tl.status AS team_lead_status,
              COUNT(DISTINCT e.employee_id) AS employee_count,
              COUNT(DISTINCT p.id) AS project_count
       FROM teams t
       INNER JOIN departments d ON d.id = t.department_id
       LEFT JOIN team_leads tl ON tl.team_id = t.id
       LEFT JOIN employees e ON e.team_id = t.id
       LEFT JOIN projects p ON p.team_id = t.id
       WHERE t.hr_id = ?
       GROUP BY t.id, t.name, t.description, t.department_id, d.name, t.created_at,
                tl.team_lead_id, tl.full_name, tl.email, tl.status
       ORDER BY t.name ASC`,
      [req.scope.hrId]
    );
    return res.status(200).json({ teams });
  } catch (err) {
    console.error('[hr/teams GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch teams.' });
  }
});

router.post('/teams', async (req, res) => {
  try {
    const name = String(req.body?.name || '').trim();
    const departmentId = parseInt(req.body?.department_id, 10);
    const description = String(req.body?.description || '').trim() || null;

    if (!name || !Number.isInteger(departmentId)) {
      return res.status(400).json({ error: 'Team name and department are required.' });
    }

    // Verify department belongs to this HR tenant
    const deptRows = await db.query(
      'SELECT id FROM departments WHERE id = ? AND hr_id = ? LIMIT 1',
      [departmentId, req.scope.hrId]
    );
    if (deptRows.length === 0) {
      return res.status(404).json({ error: 'Department not found in your organization.' });
    }

    const result = await db.query(
      'INSERT INTO teams (hr_id, department_id, name, description) VALUES (?, ?, ?, ?)',
      [req.scope.hrId, departmentId, name, description]
    );

    const [created] = await db.query(
      `SELECT t.id, t.name, t.description, t.department_id, d.name AS department_name, t.created_at
       FROM teams t
       INNER JOIN departments d ON d.id = t.department_id
       WHERE t.id = ? AND t.hr_id = ?`,
      [result.insertId, req.scope.hrId]
    );
    return res.status(201).json({ team: created });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A team with this name already exists in your organization.' });
    }
    console.error('[hr/teams POST] Error:', err.message);
    return res.status(500).json({ error: 'Failed to create team.' });
  }
});

router.delete('/teams/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid team ID.' });
    }
    const result = await db.query(
      'DELETE FROM teams WHERE id = ? AND hr_id = ?',
      [id, req.scope.hrId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Team not found.' });
    }
    return res.status(200).json({ message: 'Team deleted.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ error: 'Cannot delete team while employees or projects are assigned to it.' });
    }
    console.error('[hr/teams DELETE] Error:', err.message);
    return res.status(500).json({ error: 'Failed to delete team.' });
  }
});

// ------------------------------------------------------------------
// Team Leads CRUD (ONLY HR can create; assigned to a Team under hr_id)
// ------------------------------------------------------------------
router.get('/team-leads', async (req, res) => {
  try {
    const teamLeads = await db.query(
      `SELECT tl.team_lead_id, tl.full_name, tl.email, tl.phone, tl.status, tl.team_id, tl.created_at,
              t.name AS team_name, d.name AS department_name,
              COUNT(DISTINCT e.employee_id) AS employee_count
       FROM team_leads tl
       INNER JOIN teams t ON t.id = tl.team_id
       INNER JOIN departments d ON d.id = t.department_id
       LEFT JOIN employees e ON e.team_lead_id = tl.team_lead_id
       WHERE tl.hr_id = ?
       GROUP BY tl.team_lead_id, tl.full_name, tl.email, tl.phone, tl.status, tl.team_id, tl.created_at,
                t.name, d.name
       ORDER BY tl.team_lead_id ASC`,
      [req.scope.hrId]
    );
    return res.status(200).json({ teamLeads });
  } catch (err) {
    console.error('[hr/team-leads GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch team leads.' });
  }
});

router.post('/team-leads', async (req, res) => {
  try {
    const fullName = String(req.body?.full_name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim() || null;
    const password = String(req.body?.password || '');
    const teamId = parseInt(req.body?.team_id, 10);

    if (!fullName || !email || !password || !Number.isInteger(teamId)) {
      return res.status(400).json({ error: 'Full name, email, password, and assigned team are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const created = await db.withTransaction(async (conn) => {
      // Ensure team belongs to THIS HR tenant
      const [teamRows] = await conn.execute(
        'SELECT id, name FROM teams WHERE id = ? AND hr_id = ? LIMIT 1',
        [teamId, req.scope.hrId]
      );
      if (teamRows.length === 0) {
        const err = new Error('Selected team does not exist in your organization.');
        err.statusCode = 404;
        throw err;
      }

      // Ensure team does not already have a lead
      const [existingLead] = await conn.execute(
        'SELECT team_lead_id FROM team_leads WHERE team_id = ? LIMIT 1',
        [teamId]
      );
      if (existingLead.length > 0) {
        const err = new Error('This team already has an assigned Team Lead.');
        err.statusCode = 409;
        throw err;
      }

      const teamLeadId = await db.getNextSequenceId(conn, 'team_lead', 'TL', 4);

      await conn.execute(
        `INSERT INTO team_leads (team_lead_id, hr_id, team_id, full_name, email, phone, password_hash, role, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'TEAM_LEAD', 'ACTIVE')`,
        [teamLeadId, req.scope.hrId, teamId, fullName, email, phone, passwordHash]
      );

      await db.createNotification(conn, {
        hrId: req.scope.hrId,
        recipientRole: 'TEAM_LEAD',
        recipientId: teamLeadId,
        title: 'Welcome to SEMS',
        message: `You have been assigned as Team Lead for ${teamRows[0].name}. Your Login ID is ${teamLeadId}.`,
        category: 'ACCOUNT',
      });

      return {
        team_lead_id: teamLeadId,
        full_name: fullName,
        email,
        phone,
        team_id: teamId,
        team_name: teamRows[0].name,
        status: 'ACTIVE',
      };
    });

    return res.status(201).json({ teamLead: created });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Email or team assignment is already in use.' });
    }
    console.error('[hr/team-leads POST] Error:', err.message);
    return res.status(500).json({ error: 'Failed to create Team Lead account.' });
  }
});

router.patch('/team-leads/:id/status', async (req, res) => {
  try {
    const tlId = String(req.params.id || '').trim().toUpperCase();
    const status = String(req.body?.status || '').toUpperCase();
    if (!['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({ error: 'Status must be ACTIVE or INACTIVE.' });
    }
    const result = await db.query(
      'UPDATE team_leads SET status = ? WHERE team_lead_id = ? AND hr_id = ?',
      [status, tlId, req.scope.hrId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Team Lead not found.' });
    }
    return res.status(200).json({ message: `Team Lead status updated to ${status}.` });
  } catch (err) {
    console.error('[hr/team-leads status] Error:', err.message);
    return res.status(500).json({ error: 'Failed to update Team Lead status.' });
  }
});

router.delete('/team-leads/:id', async (req, res) => {
  try {
    const tlId = String(req.params.id || '').trim().toUpperCase();
    const result = await db.query(
      'DELETE FROM team_leads WHERE team_lead_id = ? AND hr_id = ?',
      [tlId, req.scope.hrId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Team Lead not found.' });
    }
    return res.status(200).json({ message: 'Team Lead deleted.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ error: 'Cannot delete Team Lead while employees or tasks are linked to them. Deactivate instead.' });
    }
    console.error('[hr/team-leads DELETE] Error:', err.message);
    return res.status(500).json({ error: 'Failed to delete Team Lead.' });
  }
});

// ------------------------------------------------------------------
// Projects CRUD (HR creates & assigns to Teams under their hr_id)
// ------------------------------------------------------------------
router.get('/projects', async (req, res) => {
  try {
    const projects = await db.query(
      `SELECT p.id, p.project_code, p.title, p.description, p.priority, p.status, p.deadline,
              p.team_id, t.name AS team_name, d.name AS department_name, tl.full_name AS team_lead_name,
              p.created_at,
              COUNT(DISTINCT tk.id) AS total_tasks,
              COUNT(DISTINCT CASE WHEN tk.status = 'APPROVED' THEN tk.id END) AS approved_tasks
       FROM projects p
       INNER JOIN teams t ON t.id = p.team_id
       INNER JOIN departments d ON d.id = t.department_id
       LEFT JOIN team_leads tl ON tl.team_id = t.id
       LEFT JOIN tasks tk ON tk.project_id = p.id
       WHERE p.hr_id = ?
       GROUP BY p.id, p.project_code, p.title, p.description, p.priority, p.status, p.deadline,
                p.team_id, t.name, d.name, tl.full_name, p.created_at
       ORDER BY p.created_at DESC`,
      [req.scope.hrId]
    );
    return res.status(200).json({
      projects: projects.map((p) => {
        const tot = Number(p.total_tasks || 0);
        const app = Number(p.approved_tasks || 0);
        return {
          ...p,
          total_tasks: tot,
          approved_tasks: app,
          completion_rate: tot > 0 ? Math.round((app / tot) * 100) : 0,
        };
      }),
    });
  } catch (err) {
    console.error('[hr/projects GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch projects.' });
  }
});

router.post('/projects', async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim() || null;
    const teamId = parseInt(req.body?.team_id, 10);
    const priority = String(req.body?.priority || 'MEDIUM').toUpperCase();
    const deadline = req.body?.deadline || null;

    if (!title || !Number.isInteger(teamId)) {
      return res.status(400).json({ error: 'Project title and target team are required.' });
    }
    if (!['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(priority)) {
      return res.status(400).json({ error: 'Invalid priority value.' });
    }

    const project = await db.withTransaction(async (conn) => {
      const [teamRows] = await conn.execute(
        `SELECT t.id, t.name, tl.team_lead_id
         FROM teams t
         LEFT JOIN team_leads tl ON tl.team_id = t.id
         WHERE t.id = ? AND t.hr_id = ? LIMIT 1`,
        [teamId, req.scope.hrId]
      );
      if (teamRows.length === 0) {
        const err = new Error('Target team not found in your organization.');
        err.statusCode = 404;
        throw err;
      }

      const projectCode = await db.getNextSequenceId(conn, 'project', 'PRJ', 4);
      const [ins] = await conn.execute(
        `INSERT INTO projects (project_code, hr_id, team_id, title, description, priority, status, deadline)
         VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`,
        [projectCode, req.scope.hrId, teamId, title, description, priority, deadline]
      );

      if (teamRows[0].team_lead_id) {
        await db.createNotification(conn, {
          hrId: req.scope.hrId,
          recipientRole: 'TEAM_LEAD',
          recipientId: teamRows[0].team_lead_id,
          title: `New Project Assigned: ${projectCode}`,
          message: `HR assigned project "${title}" to your team (${teamRows[0].name}).`,
          category: 'PROJECT',
        });
      }

      return {
        id: ins.insertId,
        project_code: projectCode,
        title,
        description,
        priority,
        status: 'ACTIVE',
        deadline,
        team_id: teamId,
        team_name: teamRows[0].name,
      };
    });

    return res.status(201).json({ project });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[hr/projects POST] Error:', err.message);
    return res.status(500).json({ error: 'Failed to create project.' });
  }
});

router.patch('/projects/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const status = req.body?.status ? String(req.body.status).toUpperCase() : null;
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    if (status && !['PLANNED', 'ACTIVE', 'ON_HOLD', 'COMPLETED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid project status.' });
    }
    const result = await db.query(
      'UPDATE projects SET status = COALESCE(?, status) WHERE id = ? AND hr_id = ?',
      [status, id, req.scope.hrId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    return res.status(200).json({ message: 'Project updated.' });
  } catch (err) {
    console.error('[hr/projects PATCH] Error:', err.message);
    return res.status(500).json({ error: 'Failed to update project.' });
  }
});

router.delete('/projects/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid project ID.' });
    }
    const result = await db.query(
      'DELETE FROM projects WHERE id = ? AND hr_id = ?',
      [id, req.scope.hrId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    return res.status(200).json({ message: 'Project deleted.' });
  } catch (err) {
    console.error('[hr/projects DELETE] Error:', err.message);
    return res.status(500).json({ error: 'Failed to delete project.' });
  }
});

// ------------------------------------------------------------------
// Read-only Monitoring (Employees, Tasks, Attendance, Leaves)
// ------------------------------------------------------------------
router.get('/employees', async (req, res) => {
  try {
    const employees = await db.query(
      `SELECT e.employee_id, e.first_name, e.last_name, e.email, e.phone, e.designation, e.status,
              e.team_id, t.name AS team_name, d.name AS department_name,
              e.team_lead_id, tl.full_name AS team_lead_name, e.created_at
       FROM employees e
       INNER JOIN teams t ON t.id = e.team_id
       INNER JOIN departments d ON d.id = t.department_id
       INNER JOIN team_leads tl ON tl.team_lead_id = e.team_lead_id
       WHERE e.hr_id = ?
       ORDER BY e.employee_id ASC`,
      [req.scope.hrId]
    );
    return res.status(200).json({ employees });
  } catch (err) {
    console.error('[hr/employees GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch employees.' });
  }
});

router.get('/tasks', async (req, res) => {
  try {
    const tasks = await db.query(
      `SELECT tk.id, tk.title, tk.description, tk.priority, tk.status, tk.progress, tk.deadline,
              tk.submission_url, tk.submission_notes, tk.review_feedback, tk.submitted_at, tk.reviewed_at,
              tk.project_id, p.project_code, p.title AS project_title,
              t.name AS team_name,
              tk.employee_id, CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
              tk.assigned_by_tl_id, tl.full_name AS team_lead_name, tk.updated_at
       FROM tasks tk
       INNER JOIN projects p ON p.id = tk.project_id
       INNER JOIN teams t ON t.id = tk.team_id
       INNER JOIN employees e ON e.employee_id = tk.employee_id
       INNER JOIN team_leads tl ON tl.team_lead_id = tk.assigned_by_tl_id
       WHERE tk.hr_id = ?
       ORDER BY tk.updated_at DESC`,
      [req.scope.hrId]
    );
    return res.status(200).json({ tasks });
  } catch (err) {
    console.error('[hr/tasks GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch tasks.' });
  }
});

router.get('/attendance', async (req, res) => {
  try {
    const attendance = await db.query(
      `SELECT a.id, a.employee_id, CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
              t.name AS team_name, a.work_date, a.check_in, a.check_out, a.working_hours, a.status, a.notes
       FROM attendance_logs a
       INNER JOIN employees e ON e.employee_id = a.employee_id
       INNER JOIN teams t ON t.id = a.team_id
       WHERE a.hr_id = ?
       ORDER BY a.work_date DESC, a.check_in DESC
       LIMIT 200`,
      [req.scope.hrId]
    );
    return res.status(200).json({ attendance });
  } catch (err) {
    console.error('[hr/attendance GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch attendance logs.' });
  }
});

router.get('/leaves', async (req, res) => {
  try {
    const leaves = await db.query(
      `SELECT l.id, l.employee_id, CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
              t.name AS team_name, l.leave_type, l.start_date, l.end_date, l.reason,
              l.status, l.reviewed_by, l.reviewer_role, l.review_comment, l.reviewed_at, l.created_at
       FROM leave_requests l
       INNER JOIN employees e ON e.employee_id = l.employee_id
       INNER JOIN teams t ON t.id = l.team_id
       WHERE l.hr_id = ?
       ORDER BY l.created_at DESC`,
      [req.scope.hrId]
    );
    return res.status(200).json({ leaves });
  } catch (err) {
    console.error('[hr/leaves GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch leave requests.' });
  }
});

router.patch('/leaves/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const status = String(req.body?.status || '').toUpperCase();
    const comment = String(req.body?.review_comment || '').trim() || null;

    if (!Number.isInteger(id) || !['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Valid leave ID and status (APPROVED or REJECTED) are required.' });
    }

    await db.withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        'SELECT id, employee_id, leave_type, start_date, end_date FROM leave_requests WHERE id = ? AND hr_id = ? LIMIT 1',
        [id, req.scope.hrId]
      );
      if (rows.length === 0) {
        const err = new Error('Leave request not found.');
        err.statusCode = 404;
        throw err;
      }

      await conn.execute(
        `UPDATE leave_requests
         SET status = ?, reviewed_by = ?, reviewer_role = 'HR', review_comment = ?, reviewed_at = CURRENT_TIMESTAMP
         WHERE id = ? AND hr_id = ?`,
        [status, req.scope.hrId, comment, id, req.scope.hrId]
      );

      await db.createNotification(conn, {
        hrId: req.scope.hrId,
        recipientRole: 'EMPLOYEE',
        recipientId: rows[0].employee_id,
        title: `Leave Request ${status}`,
        message: `Your ${rows[0].leave_type} leave (${rows[0].start_date} to ${rows[0].end_date}) was ${status.toLowerCase()} by HR.`,
        category: 'LEAVE',
      });
    });

    return res.status(200).json({ message: `Leave request ${status.toLowerCase()}.` });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[hr/leaves PATCH] Error:', err.message);
    return res.status(500).json({ error: 'Failed to update leave request.' });
  }
});

module.exports = router;
