const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const {
  authenticateJWT,
  authorizeRole,
  enforceOwnership,
} = require('../middleware/authMiddleware');

const router = express.Router();

// Mandatory RBAC + ownership middleware chain for ALL Team Lead endpoints
router.use(authenticateJWT, authorizeRole('TEAM_LEAD'), enforceOwnership);

// ------------------------------------------------------------------
// Team Lead Overview & Live Metrics
// ------------------------------------------------------------------
router.get('/overview', async (req, res) => {
  const { hrId, teamId } = req.scope;
  try {
    const [summary] = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM employees WHERE hr_id = ? AND team_id = ? AND status = 'ACTIVE') AS active_employees,
         (SELECT COUNT(*) FROM projects WHERE hr_id = ? AND team_id = ?) AS assigned_projects,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND team_id = ?) AS total_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND team_id = ? AND status = 'TODO') AS todo_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND team_id = ? AND status = 'IN_PROGRESS') AS in_progress_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND team_id = ? AND status = 'SUBMITTED') AS submitted_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND team_id = ? AND status = 'APPROVED') AS approved_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND team_id = ? AND status = 'REWORK') AS rework_tasks,
         (SELECT COUNT(*) FROM leave_requests WHERE hr_id = ? AND team_id = ? AND status = 'PENDING') AS pending_leaves`,
      [
        hrId, teamId,
        hrId, teamId,
        hrId, teamId,
        hrId, teamId,
        hrId, teamId,
        hrId, teamId,
        hrId, teamId,
        hrId, teamId,
        hrId, teamId,
      ]
    );

    const statusBreakdown = await db.query(
      `SELECT status, COUNT(*) AS count
       FROM tasks
       WHERE hr_id = ? AND team_id = ?
       GROUP BY status`,
      [hrId, teamId]
    );

    const workloadByEmployee = await db.query(
      `SELECT e.employee_id, CONCAT(e.first_name, ' ', e.last_name) AS name,
              COUNT(tk.id) AS total_tasks,
              COUNT(CASE WHEN tk.status = 'APPROVED' THEN 1 END) AS approved_tasks
       FROM employees e
       LEFT JOIN tasks tk ON tk.employee_id = e.employee_id AND tk.team_id = e.team_id
       WHERE e.hr_id = ? AND e.team_id = ? AND e.status = 'ACTIVE'
       GROUP BY e.employee_id, e.first_name, e.last_name
       ORDER BY e.employee_id ASC`,
      [hrId, teamId]
    );

    return res.status(200).json({
      summary: {
        active_employees: Number(summary.active_employees || 0),
        assigned_projects: Number(summary.assigned_projects || 0),
        total_tasks: Number(summary.total_tasks || 0),
        todo_tasks: Number(summary.todo_tasks || 0),
        in_progress_tasks: Number(summary.in_progress_tasks || 0),
        submitted_tasks: Number(summary.submitted_tasks || 0),
        approved_tasks: Number(summary.approved_tasks || 0),
        rework_tasks: Number(summary.rework_tasks || 0),
        pending_leaves: Number(summary.pending_leaves || 0),
      },
      statusBreakdown: statusBreakdown.map((r) => ({ status: r.status, count: Number(r.count) })),
      workloadByEmployee: workloadByEmployee.map((r) => ({
        employee_id: r.employee_id,
        name: r.name,
        total_tasks: Number(r.total_tasks || 0),
        approved_tasks: Number(r.approved_tasks || 0),
      })),
    });
  } catch (err) {
    console.error('[tl/overview] Error:', err.message);
    return res.status(500).json({ error: 'Failed to load Team Lead overview.' });
  }
});

// ------------------------------------------------------------------
// Assigned Projects (read-only for TL's team_id)
// ------------------------------------------------------------------
router.get('/projects', async (req, res) => {
  try {
    const projects = await db.query(
      `SELECT p.id, p.project_code, p.title, p.description, p.priority, p.status, p.deadline, p.created_at,
              COUNT(DISTINCT tk.id) AS total_tasks,
              COUNT(DISTINCT CASE WHEN tk.status = 'APPROVED' THEN tk.id END) AS approved_tasks
       FROM projects p
       LEFT JOIN tasks tk ON tk.project_id = p.id
       WHERE p.hr_id = ? AND p.team_id = ?
       GROUP BY p.id, p.project_code, p.title, p.description, p.priority, p.status, p.deadline, p.created_at
       ORDER BY p.created_at DESC`,
      [req.scope.hrId, req.scope.teamId]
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
    console.error('[tl/projects GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch assigned projects.' });
  }
});

// ------------------------------------------------------------------
// Employees CRUD (ONLY TL can create; inherits hr_id, team_id, team_lead_id from JWT/DB)
// ------------------------------------------------------------------
router.get('/employees', async (req, res) => {
  try {
    const employees = await db.query(
      `SELECT e.employee_id, e.first_name, e.last_name, e.email, e.phone, e.designation, e.status, e.created_at,
              COUNT(DISTINCT tk.id) AS total_tasks,
              COUNT(DISTINCT CASE WHEN tk.status = 'APPROVED' THEN tk.id END) AS approved_tasks
       FROM employees e
       LEFT JOIN tasks tk ON tk.employee_id = e.employee_id
       WHERE e.hr_id = ? AND e.team_id = ? AND e.team_lead_id = ?
       GROUP BY e.employee_id, e.first_name, e.last_name, e.email, e.phone, e.designation, e.status, e.created_at
       ORDER BY e.employee_id ASC`,
      [req.scope.hrId, req.scope.teamId, req.scope.teamLeadId]
    );
    return res.status(200).json({ employees });
  } catch (err) {
    console.error('[tl/employees GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch team employees.' });
  }
});

router.post('/employees', async (req, res) => {
  try {
    const firstName = String(req.body?.first_name || '').trim();
    const lastName = String(req.body?.last_name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim() || null;
    const designation = String(req.body?.designation || '').trim();
    const password = String(req.body?.password || '');

    if (!firstName || !email || !designation || !password) {
      return res.status(400).json({ error: 'First name, email, designation, and initial password are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Initial password must be at least 8 characters long.' });
    }

    // Derive ownership strictly from authenticated Team Lead record (never req.body)
    const { hrId, teamId, teamLeadId } = req.scope;
    const passwordHash = await bcrypt.hash(password, 12);

    const created = await db.withTransaction(async (conn) => {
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
        message: `Your account has been created by Team Lead ${req.user.full_name}. Login ID: ${employeeId}.`,
        category: 'ACCOUNT',
      });

      await db.createNotification(conn, {
        hrId,
        recipientRole: 'HR',
        recipientId: hrId,
        title: 'New Employee Onboarded',
        message: `Team Lead ${req.user.full_name} added ${firstName} ${lastName} (${employeeId}) to ${req.user.team_name}.`,
        category: 'ACCOUNT',
      });

      return {
        employee_id: employeeId,
        first_name: firstName,
        last_name: lastName,
        email,
        phone,
        designation,
        status: 'ACTIVE',
        team_id: teamId,
        team_lead_id: teamLeadId,
      };
    });

    return res.status(201).json({ employee: created });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'An employee with this email already exists.' });
    }
    console.error('[tl/employees POST] Error:', err.message);
    return res.status(500).json({ error: 'Failed to create Employee account.' });
  }
});

router.patch('/employees/:employeeId/status', async (req, res) => {
  try {
    const employeeId = String(req.params.employeeId || '').trim().toUpperCase();
    const status = String(req.body?.status || '').toUpperCase();
    if (!['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({ error: 'Status must be ACTIVE or INACTIVE.' });
    }

    const result = await db.query(
      'UPDATE employees SET status = ? WHERE employee_id = ? AND hr_id = ? AND team_id = ? AND team_lead_id = ?',
      [status, employeeId, req.scope.hrId, req.scope.teamId, req.scope.teamLeadId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Employee not found in your team.' });
    }
    return res.status(200).json({ message: `Employee status updated to ${status}.` });
  } catch (err) {
    console.error('[tl/employees status] Error:', err.message);
    return res.status(500).json({ error: 'Failed to update employee status.' });
  }
});

router.delete('/employees/:employeeId', async (req, res) => {
  try {
    const employeeId = String(req.params.employeeId || '').trim().toUpperCase();
    const result = await db.query(
      'DELETE FROM employees WHERE employee_id = ? AND hr_id = ? AND team_id = ? AND team_lead_id = ?',
      [employeeId, req.scope.hrId, req.scope.teamId, req.scope.teamLeadId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Employee not found in your team.' });
    }
    return res.status(200).json({ message: 'Employee deleted.' });
  } catch (err) {
    console.error('[tl/employees DELETE] Error:', err.message);
    return res.status(500).json({ error: 'Failed to delete employee.' });
  }
});

// ------------------------------------------------------------------
// Tasks CRUD & Submission Review (Approve / Rework with feedback)
// ------------------------------------------------------------------
router.get('/tasks', async (req, res) => {
  try {
    const tasks = await db.query(
      `SELECT tk.id, tk.title, tk.description, tk.priority, tk.status, tk.progress, tk.deadline,
              tk.submission_notes, tk.submission_url, tk.submitted_at,
              tk.review_feedback, tk.reviewed_at, tk.created_at, tk.updated_at,
              tk.project_id, p.project_code, p.title AS project_title,
              tk.employee_id, CONCAT(e.first_name, ' ', e.last_name) AS employee_name
       FROM tasks tk
       INNER JOIN projects p ON p.id = tk.project_id
       INNER JOIN employees e ON e.employee_id = tk.employee_id
       WHERE tk.hr_id = ? AND tk.team_id = ?
       ORDER BY tk.updated_at DESC`,
      [req.scope.hrId, req.scope.teamId]
    );
    return res.status(200).json({ tasks });
  } catch (err) {
    console.error('[tl/tasks GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch team tasks.' });
  }
});

router.post('/tasks', async (req, res) => {
  try {
    const projectId = parseInt(req.body?.project_id, 10);
    const employeeId = String(req.body?.employee_id || '').trim().toUpperCase();
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim() || null;
    const priority = String(req.body?.priority || 'MEDIUM').toUpperCase();
    const deadline = req.body?.deadline || null;

    if (!Number.isInteger(projectId) || !employeeId || !title) {
      return res.status(400).json({ error: 'Project, employee, and task title are required.' });
    }
    if (!['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(priority)) {
      return res.status(400).json({ error: 'Invalid priority value.' });
    }

    const { hrId, teamId, teamLeadId } = req.scope;

    const created = await db.withTransaction(async (conn) => {
      // Verify project is assigned to THIS TL's team
      const [projRows] = await conn.execute(
        'SELECT id, project_code, title FROM projects WHERE id = ? AND hr_id = ? AND team_id = ? LIMIT 1',
        [projectId, hrId, teamId]
      );
      if (projRows.length === 0) {
        const err = new Error('Project not found or not assigned to your team.');
        err.statusCode = 404;
        throw err;
      }

      // Verify employee belongs to THIS TL's team and is ACTIVE
      const [empRows] = await conn.execute(
        'SELECT employee_id, first_name, status FROM employees WHERE employee_id = ? AND hr_id = ? AND team_id = ? LIMIT 1',
        [employeeId, hrId, teamId]
      );
      if (empRows.length === 0) {
        const err = new Error('Employee not found in your team.');
        err.statusCode = 404;
        throw err;
      }
      if (empRows[0].status !== 'ACTIVE') {
        const err = new Error('Cannot assign task to an inactive employee.');
        err.statusCode = 400;
        throw err;
      }

      const [ins] = await conn.execute(
        `INSERT INTO tasks
           (hr_id, project_id, team_id, assigned_by_tl_id, employee_id, title, description, priority, status, progress, deadline)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'TODO', 0, ?)`,
        [hrId, projectId, teamId, teamLeadId, employeeId, title, description, priority, deadline]
      );

      await db.createNotification(conn, {
        hrId,
        recipientRole: 'EMPLOYEE',
        recipientId: employeeId,
        title: `New Task: ${title}`,
        message: `Assigned under project ${projRows[0].project_code} (${projRows[0].title}) by ${req.user.full_name}.`,
        category: 'TASK',
      });

      return {
        id: ins.insertId,
        project_id: projectId,
        project_code: projRows[0].project_code,
        employee_id: employeeId,
        title,
        description,
        priority,
        status: 'TODO',
        progress: 0,
        deadline,
      };
    });

    return res.status(201).json({ task: created });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[tl/tasks POST] Error:', err.message);
    return res.status(500).json({ error: 'Failed to create task.' });
  }
});

router.patch('/tasks/:id/review', async (req, res) => {
  try {
    const taskId = parseInt(req.params.id, 10);
    const decision = String(req.body?.decision || '').toUpperCase();
    const feedback = String(req.body?.feedback || '').trim() || null;

    if (!Number.isInteger(taskId) || !['APPROVED', 'REWORK'].includes(decision)) {
      return res.status(400).json({ error: 'Valid task ID and decision (APPROVED or REWORK) are required.' });
    }
    if (decision === 'REWORK' && !feedback) {
      return res.status(400).json({ error: 'Feedback is required when requesting rework.' });
    }

    const progress = decision === 'APPROVED' ? 100 : 50;

    await db.withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        'SELECT id, title, employee_id, status FROM tasks WHERE id = ? AND hr_id = ? AND team_id = ? LIMIT 1',
        [taskId, req.scope.hrId, req.scope.teamId]
      );
      if (rows.length === 0) {
        const err = new Error('Task not found in your team.');
        err.statusCode = 404;
        throw err;
      }
      if (rows[0].status !== 'SUBMITTED') {
        const err = new Error('Only submitted tasks can be reviewed.');
        err.statusCode = 400;
        throw err;
      }

      await conn.execute(
        `UPDATE tasks
         SET status = ?, progress = ?, review_feedback = ?, reviewed_at = CURRENT_TIMESTAMP
         WHERE id = ? AND hr_id = ? AND team_id = ?`,
        [decision, progress, feedback, taskId, req.scope.hrId, req.scope.teamId]
      );

      await db.createNotification(conn, {
        hrId: req.scope.hrId,
        recipientRole: 'EMPLOYEE',
        recipientId: rows[0].employee_id,
        title: decision === 'APPROVED' ? 'Task Approved' : 'Rework Requested',
        message: decision === 'APPROVED'
          ? `Your submission for "${rows[0].title}" was approved.`
          : `Rework requested on "${rows[0].title}": ${feedback}`,
        category: 'TASK',
      });
    });

    return res.status(200).json({ message: `Task marked as ${decision}.` });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[tl/tasks review] Error:', err.message);
    return res.status(500).json({ error: 'Failed to review task.' });
  }
});

// ------------------------------------------------------------------
// Team Attendance & Leaves
// ------------------------------------------------------------------
router.get('/attendance', async (req, res) => {
  try {
    const attendance = await db.query(
      `SELECT a.id, a.employee_id, CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
              a.work_date, a.check_in, a.check_out, a.working_hours, a.status, a.notes
       FROM attendance_logs a
       INNER JOIN employees e ON e.employee_id = a.employee_id
       WHERE a.hr_id = ? AND a.team_id = ?
       ORDER BY a.work_date DESC, a.check_in DESC
       LIMIT 150`,
      [req.scope.hrId, req.scope.teamId]
    );
    return res.status(200).json({ attendance });
  } catch (err) {
    console.error('[tl/attendance GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch team attendance.' });
  }
});

router.get('/leaves', async (req, res) => {
  try {
    const leaves = await db.query(
      `SELECT l.id, l.employee_id, CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
              l.leave_type, l.start_date, l.end_date, l.reason, l.status,
              l.reviewed_by, l.reviewer_role, l.review_comment, l.reviewed_at, l.created_at
       FROM leave_requests l
       INNER JOIN employees e ON e.employee_id = l.employee_id
       WHERE l.hr_id = ? AND l.team_id = ?
       ORDER BY l.created_at DESC`,
      [req.scope.hrId, req.scope.teamId]
    );
    return res.status(200).json({ leaves });
  } catch (err) {
    console.error('[tl/leaves GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch team leave requests.' });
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
        'SELECT id, employee_id, leave_type, start_date, end_date FROM leave_requests WHERE id = ? AND hr_id = ? AND team_id = ? LIMIT 1',
        [id, req.scope.hrId, req.scope.teamId]
      );
      if (rows.length === 0) {
        const err = new Error('Leave request not found in your team.');
        err.statusCode = 404;
        throw err;
      }

      await conn.execute(
        `UPDATE leave_requests
         SET status = ?, reviewed_by = ?, reviewer_role = 'TEAM_LEAD', review_comment = ?, reviewed_at = CURRENT_TIMESTAMP
         WHERE id = ? AND hr_id = ? AND team_id = ?`,
        [status, req.scope.teamLeadId, comment, id, req.scope.hrId, req.scope.teamId]
      );

      await db.createNotification(conn, {
        hrId: req.scope.hrId,
        recipientRole: 'EMPLOYEE',
        recipientId: rows[0].employee_id,
        title: `Leave Request ${status}`,
        message: `Your ${rows[0].leave_type} leave (${rows[0].start_date} to ${rows[0].end_date}) was ${status.toLowerCase()} by Team Lead ${req.user.full_name}.`,
        category: 'LEAVE',
      });
    });

    return res.status(200).json({ message: `Leave request ${status.toLowerCase()}.` });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[tl/leaves PATCH] Error:', err.message);
    return res.status(500).json({ error: 'Failed to update leave request.' });
  }
});

module.exports = router;
