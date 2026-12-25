const path = require('path');
const fs = require('fs');
const envLocalPath = path.join(__dirname, '../.env.local');
const envPath = path.join(__dirname, '../.env');
if (fs.existsSync(envLocalPath) || fs.existsSync(envPath)) {
  require('dotenv').config({
    path: fs.existsSync(envLocalPath) ? envLocalPath : envPath,
  });
}

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const db = require('./config/db');
const { isCloudinaryConfigured } = require('./config/cloudinary');

const authRoutes = require('./routes/authRoutes');
const publicRoutes = require('./routes/publicRoutes');
const hrRoutes = require('./routes/hrRoutes');
const tlRoutes = require('./routes/tlRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const legacyCompatRoutes = require('./routes/legacyCompatRoutes');

const app = express();

app.use(cors({
  origin: process.env.FRONTEND_ORIGIN || true,
  credentials: true,
}));
app.use(express.json({ limit: '15mb' }));
app.use(cookieParser());
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

// Ensure DB connection / JSON store is initialized once before handling API requests
let initPromise = null;
function ensureInitialized() {
  if (!initPromise) {
    initPromise = db.verifyDatabaseConnection().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

app.use('/api', async (_req, _res, next) => {
  try {
    await ensureInitialized();
    next();
  } catch (err) {
    next(err);
  }
});

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    await db.query('SELECT 1 AS ok');
    return res.status(200).json({
      status: 'online',
      database: db.isJsonMode() ? 'json-local' : 'mysql',
      cloudinary: isCloudinaryConfigured() ? 'configured' : 'unconfigured',
    });
  } catch (err) {
    return res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      error: err.message,
    });
  }
});

// Mount strictly scoped route groups
app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.get('/api/company', async (_req, res) => {
  try {
    const [counts] = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM employees WHERE status = 'ACTIVE') AS employee_count,
         (SELECT COUNT(*) FROM departments) AS department_count,
         (SELECT COUNT(*) FROM teams) AS team_count,
         (SELECT COUNT(*) FROM projects) AS project_count,
         (SELECT COUNT(*) FROM tasks) AS task_count,
         (SELECT COUNT(*) FROM tasks WHERE status = 'APPROVED') AS approved_task_count`
    );
    const departments = await db.query('SELECT id, name, description FROM departments ORDER BY name ASC');
    const teams = await db.query(
      `SELECT t.id, t.name, d.name AS department_name
       FROM teams t
       INNER JOIN departments d ON d.id = t.department_id
       ORDER BY t.name ASC`
    );
    const taskCount = Number(counts.task_count || 0);
    const approvedCount = Number(counts.approved_task_count || 0);
    return res.status(200).json({
      company: {
        name: 'Innovtrix',
        logo: '',
        about: 'Smart Employee Management System powered by real MySQL data and strict multi-tenant RBAC.',
        mission: 'To empower organizations with secure, isolated workforce, project, and task workflows.',
        vision: 'Transparent, role-driven engineering operations backed by live telemetry.',
        statistics: {
          employee_count: Number(counts.employee_count || 0),
          department_count: Number(counts.department_count || 0),
          team_count: Number(counts.team_count || 0),
          project_count: Number(counts.project_count || 0),
          performance_overview: taskCount > 0 ? Math.round((approvedCount / taskCount) * 100) : 0,
        },
      },
      departments,
      teams,
      announcements: [],
      careers: [],
      contact: { email: '', phone: '', address: '' },
    });
  } catch (err) {
    console.error('[api/company] Error:', err.message);
    return res.status(500).json({ error: 'Failed to load live company data.' });
  }
});
app.use('/api/hr', hrRoutes);
app.use('/api/tl', tlRoutes);
app.use('/api/employee', employeeRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api', legacyCompatRoutes);

// JSON 404 for unknown API paths
app.use('/api', (_req, res) => {
  return res.status(404).json({ error: 'API endpoint not found.' });
});

// Global JSON error handler
app.use((err, _req, res, _next) => {
  console.error('[Express Error]', err);
  const status = err.statusCode || 500;
  return res.status(status).json({ error: err.message || 'Internal server error.' });
});

module.exports = { app, ensureInitialized };
