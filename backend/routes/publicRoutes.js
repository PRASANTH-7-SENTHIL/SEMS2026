const express = require('express');
const db = require('../config/db');

const router = express.Router();

// Public aggregate metrics strictly from live MySQL counts (no tenant PII, no mocks)
router.get('/overview', async (_req, res) => {
  try {
    const [counts] = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM hr_accounts WHERE status = 'ACTIVE') AS hr_count,
         (SELECT COUNT(*) FROM departments) AS department_count,
         (SELECT COUNT(*) FROM teams) AS team_count,
         (SELECT COUNT(*) FROM employees WHERE status = 'ACTIVE') AS employee_count,
         (SELECT COUNT(*) FROM projects) AS project_count,
         (SELECT COUNT(*) FROM tasks) AS task_count,
         (SELECT COUNT(*) FROM tasks WHERE status = 'APPROVED') AS approved_task_count`
    );

    const taskCount = Number(counts.task_count || 0);
    const approvedCount = Number(counts.approved_task_count || 0);
    const completionRate = taskCount > 0 ? Math.round((approvedCount / taskCount) * 100) : 0;

    return res.status(200).json({
      statistics: {
        hr_count: Number(counts.hr_count || 0),
        department_count: Number(counts.department_count || 0),
        team_count: Number(counts.team_count || 0),
        employee_count: Number(counts.employee_count || 0),
        project_count: Number(counts.project_count || 0),
        task_count: taskCount,
        approved_task_count: approvedCount,
        completion_rate: completionRate,
      },
    });
  } catch (err) {
    console.error('[public/overview] Error:', err.message);
    return res.status(500).json({ error: 'Failed to load live system statistics from MySQL.' });
  }
});

module.exports = router;
