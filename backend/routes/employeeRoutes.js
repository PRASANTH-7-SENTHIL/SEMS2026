const express = require('express');
const db = require('../config/db');
const { uploadDataUri } = require('../config/cloudinary');
const {
  authenticateJWT,
  authorizeRole,
  enforceOwnership,
} = require('../middleware/authMiddleware');

const router = express.Router();

// Mandatory RBAC + ownership middleware chain for ALL Employee endpoints
router.use(authenticateJWT, authorizeRole('EMPLOYEE'), enforceOwnership);

// ------------------------------------------------------------------
// Employee Overview & Live Stats
// ------------------------------------------------------------------
router.get('/overview', async (req, res) => {
  const { hrId, employeeId } = req.scope;
  try {
    const [summary] = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND employee_id = ?) AS total_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND employee_id = ? AND status = 'TODO') AS todo_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND employee_id = ? AND status = 'IN_PROGRESS') AS in_progress_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND employee_id = ? AND status = 'SUBMITTED') AS submitted_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND employee_id = ? AND status = 'APPROVED') AS approved_tasks,
         (SELECT COUNT(*) FROM tasks WHERE hr_id = ? AND employee_id = ? AND status = 'REWORK') AS rework_tasks,
         (SELECT COUNT(*) FROM leave_requests WHERE hr_id = ? AND employee_id = ? AND status = 'PENDING') AS pending_leaves,
         (SELECT COUNT(*) FROM attendance_logs WHERE hr_id = ? AND employee_id = ?) AS attendance_days`,
      [
        hrId, employeeId,
        hrId, employeeId,
        hrId, employeeId,
        hrId, employeeId,
        hrId, employeeId,
        hrId, employeeId,
        hrId, employeeId,
        hrId, employeeId,
      ]
    );

    const statusBreakdown = await db.query(
      `SELECT status, COUNT(*) AS count
       FROM tasks
       WHERE hr_id = ? AND employee_id = ?
       GROUP BY status`,
      [hrId, employeeId]
    );

    const today = new Date().toISOString().slice(0, 10);
    const todayAttendanceRows = await db.query(
      'SELECT id, work_date, check_in, check_out, working_hours, status FROM attendance_logs WHERE employee_id = ? AND work_date = ? LIMIT 1',
      [employeeId, today]
    );

    return res.status(200).json({
      summary: {
        total_tasks: Number(summary.total_tasks || 0),
        todo_tasks: Number(summary.todo_tasks || 0),
        in_progress_tasks: Number(summary.in_progress_tasks || 0),
        submitted_tasks: Number(summary.submitted_tasks || 0),
        approved_tasks: Number(summary.approved_tasks || 0),
        rework_tasks: Number(summary.rework_tasks || 0),
        pending_leaves: Number(summary.pending_leaves || 0),
        attendance_days: Number(summary.attendance_days || 0),
      },
      statusBreakdown: statusBreakdown.map((r) => ({ status: r.status, count: Number(r.count) })),
      todayAttendance: todayAttendanceRows[0] || null,
    });
  } catch (err) {
    console.error('[employee/overview] Error:', err.message);
    return res.status(500).json({ error: 'Failed to load employee overview.' });
  }
});

// ------------------------------------------------------------------
// Assigned Tasks (view, update TODO/REWORK -> IN_PROGRESS, submit w/ Cloudinary)
// ------------------------------------------------------------------
router.get('/tasks', async (req, res) => {
  try {
    const tasks = await db.query(
      `SELECT tk.id, tk.title, tk.description, tk.priority, tk.status, tk.progress, tk.deadline,
              tk.submission_notes, tk.submission_url, tk.submitted_at,
              tk.review_feedback, tk.reviewed_at, tk.created_at, tk.updated_at,
              p.project_code, p.title AS project_title,
              tl.full_name AS assigned_by_name
       FROM tasks tk
       INNER JOIN projects p ON p.id = tk.project_id
       INNER JOIN team_leads tl ON tl.team_lead_id = tk.assigned_by_tl_id
       WHERE tk.hr_id = ? AND tk.employee_id = ?
       ORDER BY tk.updated_at DESC`,
      [req.scope.hrId, req.scope.employeeId]
    );
    return res.status(200).json({ tasks });
  } catch (err) {
    console.error('[employee/tasks GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch assigned tasks.' });
  }
});

router.patch('/tasks/:id/status', async (req, res) => {
  try {
    const taskId = parseInt(req.params.id, 10);
    const nextStatus = String(req.body?.status || '').toUpperCase();

    if (!Number.isInteger(taskId) || !['IN_PROGRESS'].includes(nextStatus)) {
      return res.status(400).json({ error: 'Valid task ID required. Use the submit endpoint to mark a task SUBMITTED.' });
    }

    const rows = await db.query(
      'SELECT id, status FROM tasks WHERE id = ? AND hr_id = ? AND employee_id = ? LIMIT 1',
      [taskId, req.scope.hrId, req.scope.employeeId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    if (!['TODO', 'REWORK'].includes(rows[0].status)) {
      return res.status(400).json({ error: `Cannot transition task from ${rows[0].status} to IN_PROGRESS.` });
    }

    await db.query(
      'UPDATE tasks SET status = ?, progress = ? WHERE id = ? AND hr_id = ? AND employee_id = ?',
      ['IN_PROGRESS', 50, taskId, req.scope.hrId, req.scope.employeeId]
    );
    return res.status(200).json({ message: 'Task moved to IN_PROGRESS.' });
  } catch (err) {
    console.error('[employee/tasks status] Error:', err.message);
    return res.status(500).json({ error: 'Failed to update task status.' });
  }
});

router.post('/tasks/:id/submit', async (req, res) => {
  try {
    const taskId = parseInt(req.params.id, 10);
    const notes = String(req.body?.submission_notes || '').trim();
    const attachmentDataUri = req.body?.attachment_data_uri || null;

    if (!Number.isInteger(taskId)) {
      return res.status(400).json({ error: 'Invalid task ID.' });
    }

    const rows = await db.query(
      'SELECT id, title, status, assigned_by_tl_id FROM tasks WHERE id = ? AND hr_id = ? AND employee_id = ? LIMIT 1',
      [taskId, req.scope.hrId, req.scope.employeeId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Task not found.' });
    }
    if (!['TODO', 'IN_PROGRESS', 'REWORK'].includes(rows[0].status)) {
      return res.status(400).json({ error: `Task in status ${rows[0].status} cannot be submitted.` });
    }

    let submissionUrl = null;
    let submissionPublicId = null;

    if (attachmentDataUri) {
      const upload = await uploadDataUri(attachmentDataUri, {
        folder: `sems/${req.scope.hrId}/task-${taskId}`,
      });
      submissionUrl = upload.url;
      submissionPublicId = upload.publicId;
    }

    await db.withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE tasks
         SET status = 'SUBMITTED',
             progress = 90,
             submission_notes = ?,
             submission_url = COALESCE(?, submission_url),
             submission_public_id = COALESCE(?, submission_public_id),
             submitted_at = CURRENT_TIMESTAMP
         WHERE id = ? AND hr_id = ? AND employee_id = ?`,
        [notes || null, submissionUrl, submissionPublicId, taskId, req.scope.hrId, req.scope.employeeId]
      );

      await db.createNotification(conn, {
        hrId: req.scope.hrId,
        recipientRole: 'TEAM_LEAD',
        recipientId: rows[0].assigned_by_tl_id,
        title: `Task Submitted: ${rows[0].title}`,
        message: `${req.user.full_name} (${req.scope.employeeId}) submitted work for review.`,
        category: 'TASK',
      });
    });

    return res.status(200).json({
      message: 'Task submitted for Team Lead review.',
      submission_url: submissionUrl,
    });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error('[employee/tasks submit] Error:', err.message);
    return res.status(500).json({ error: 'Failed to submit task.' });
  }
});

// ------------------------------------------------------------------
// Attendance Check-In / Check-Out
// ------------------------------------------------------------------
router.get('/attendance', async (req, res) => {
  try {
    const attendance = await db.query(
      `SELECT id, work_date, check_in, check_out, working_hours, status, notes
       FROM attendance_logs
       WHERE hr_id = ? AND employee_id = ?
       ORDER BY work_date DESC
       LIMIT 60`,
      [req.scope.hrId, req.scope.employeeId]
    );
    return res.status(200).json({ attendance });
  } catch (err) {
    console.error('[employee/attendance GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch attendance logs.' });
  }
});

router.post('/attendance/check-in', async (req, res) => {
  try {
    const now = new Date();
    const workDate = now.toISOString().slice(0, 10);
    const checkIn = now.toTimeString().slice(0, 8);
    const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30);
    const status = isLate ? 'LATE' : 'PRESENT';

    await db.query(
      `INSERT INTO attendance_logs (hr_id, team_id, employee_id, work_date, check_in, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [req.scope.hrId, req.scope.teamId, req.scope.employeeId, workDate, checkIn, status]
    );

    return res.status(201).json({
      message: 'Checked in successfully.',
      work_date: workDate,
      check_in: checkIn,
      status,
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'You have already checked in today.' });
    }
    console.error('[employee/attendance check-in] Error:', err.message);
    return res.status(500).json({ error: 'Failed to record check-in.' });
  }
});

router.post('/attendance/check-out', async (req, res) => {
  try {
    const now = new Date();
    const workDate = now.toISOString().slice(0, 10);
    const checkOut = now.toTimeString().slice(0, 8);

    const rows = await db.query(
      'SELECT id, check_in, check_out FROM attendance_logs WHERE employee_id = ? AND work_date = ? LIMIT 1',
      [req.scope.employeeId, workDate]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'No check-in record found for today.' });
    }
    if (rows[0].check_out) {
      return res.status(409).json({ error: 'You have already checked out today.' });
    }

    const [inH, inM, inS] = String(rows[0].check_in).split(':').map(Number);
    const inSec = inH * 3600 + inM * 60 + (inS || 0);
    const outSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
    const workingHours = Math.max(0, Number(((outSec - inSec) / 3600).toFixed(2)));

    await db.query(
      'UPDATE attendance_logs SET check_out = ?, working_hours = ? WHERE id = ?',
      [checkOut, workingHours, rows[0].id]
    );

    return res.status(200).json({
      message: 'Checked out successfully.',
      check_out: checkOut,
      working_hours: workingHours,
    });
  } catch (err) {
    console.error('[employee/attendance check-out] Error:', err.message);
    return res.status(500).json({ error: 'Failed to record check-out.' });
  }
});

// ------------------------------------------------------------------
// Leave Requests
// ------------------------------------------------------------------
router.get('/leaves', async (req, res) => {
  try {
    const leaves = await db.query(
      `SELECT id, leave_type, start_date, end_date, reason, status,
              reviewed_by, reviewer_role, review_comment, reviewed_at, created_at
       FROM leave_requests
       WHERE hr_id = ? AND employee_id = ?
       ORDER BY created_at DESC`,
      [req.scope.hrId, req.scope.employeeId]
    );
    return res.status(200).json({ leaves });
  } catch (err) {
    console.error('[employee/leaves GET] Error:', err.message);
    return res.status(500).json({ error: 'Failed to fetch leave requests.' });
  }
});

router.post('/leaves', async (req, res) => {
  try {
    const leaveType = String(req.body?.leave_type || '').toUpperCase();
    const startDate = String(req.body?.start_date || '').trim();
    const endDate = String(req.body?.end_date || '').trim();
    const reason = String(req.body?.reason || '').trim();

    if (!['CASUAL', 'SICK', 'ANNUAL', 'UNPAID', 'OTHER'].includes(leaveType) || !startDate || !endDate || !reason) {
      return res.status(400).json({ error: 'Leave type, start date, end date, and reason are required.' });
    }
    if (endDate < startDate) {
      return res.status(400).json({ error: 'End date cannot be before start date.' });
    }

    const created = await db.withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        `INSERT INTO leave_requests (hr_id, team_id, employee_id, leave_type, start_date, end_date, reason, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
        [req.scope.hrId, req.scope.teamId, req.scope.employeeId, leaveType, startDate, endDate, reason]
      );

      await db.createNotification(conn, {
        hrId: req.scope.hrId,
        recipientRole: 'TEAM_LEAD',
        recipientId: req.user.team_lead_id,
        title: `Leave Request: ${req.user.full_name}`,
        message: `${req.scope.employeeId} requested ${leaveType} leave from ${startDate} to ${endDate}.`,
        category: 'LEAVE',
      });

      return {
        id: ins.insertId,
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        reason,
        status: 'PENDING',
      };
    });

    return res.status(201).json({ leave: created });
  } catch (err) {
    console.error('[employee/leaves POST] Error:', err.message);
    return res.status(500).json({ error: 'Failed to submit leave request.' });
  }
});

module.exports = router;
