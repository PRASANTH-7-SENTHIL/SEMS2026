const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const {
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
  authenticateJWT,
} = require('../middleware/authMiddleware');

const router = express.Router();

// Disable public signup explicitly
router.post('/register', (_req, res) => {
  return res.status(403).json({ error: 'Public registration is disabled. Accounts are provisioned by administrators.' });
});
router.post('/signup', (_req, res) => {
  return res.status(403).json({ error: 'Public signup is disabled. Accounts are provisioned by administrators.' });
});

// 1. HR Login Portal (Email + Password only)
router.post('/login/hr', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'HR email and password are required.' });
    }

    const rows = await db.query(
      'SELECT hr_id, full_name, email, password_hash, role, status FROM hr_accounts WHERE LOWER(email) = ? LIMIT 1',
      [email]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid HR credentials.' });
    }

    const user = rows[0];
    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'This HR account is deactivated.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid HR credentials.' });
    }

    const token = signAuthToken({ sub: user.hr_id, role: 'HR', hr_id: user.hr_id });
    setAuthCookie(res, token);

    return res.status(200).json({
      user: {
        role: 'HR',
        id: user.hr_id,
        hr_id: user.hr_id,
        full_name: user.full_name,
        email: user.email,
        status: user.status,
      },
      redirectTo: '/hr_dashboard',
    });
  } catch (err) {
    console.error('[auth/login/hr] Error:', err.message);
    return res.status(500).json({ error: 'Authentication service error.' });
  }
});

// 2. Team Lead Login Portal (Email ONLY + Password)
router.post('/login/team-lead', async (req, res) => {
  try {
    const email = String(req.body?.email || req.body?.identifier || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Team Lead email and password are required.' });
    }
    if (!email.includes('@')) {
      return res.status(400).json({ error: 'Please log in using your registered email address (not Team Lead ID).' });
    }

    const rows = await db.query(
      `SELECT tl.team_lead_id, tl.hr_id, tl.team_id, tl.full_name, tl.email, tl.phone,
              tl.password_hash, tl.role, tl.status,
              t.name AS team_name, d.name AS department_name
       FROM team_leads tl
       INNER JOIN teams t ON t.id = tl.team_id
       INNER JOIN departments d ON d.id = t.department_id
       WHERE LOWER(tl.email) = LOWER(?)
       LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid Team Lead credentials.' });
    }

    const user = rows[0];
    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'This Team Lead account is deactivated.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid Team Lead credentials.' });
    }

    const token = signAuthToken({
      sub: user.team_lead_id,
      role: 'TEAM_LEAD',
      hr_id: user.hr_id,
      team_id: user.team_id,
    });
    setAuthCookie(res, token);

    return res.status(200).json({
      user: {
        role: 'TEAM_LEAD',
        id: user.team_lead_id,
        team_lead_id: user.team_lead_id,
        hr_id: user.hr_id,
        team_id: user.team_id,
        team_name: user.team_name,
        department_name: user.department_name,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        status: user.status,
      },
      redirectTo: '/team_lead_dashboard',
    });
  } catch (err) {
    console.error('[auth/login/team-lead] Error:', err.message);
    return res.status(500).json({ error: 'Authentication service error.' });
  }
});

// 3. Employee Login Portal (Email ONLY + Password)
router.post('/login/employee', async (req, res) => {
  try {
    const email = String(req.body?.email || req.body?.identifier || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Employee email and password are required.' });
    }
    if (!email.includes('@')) {
      return res.status(400).json({ error: 'Please log in using your registered email address (not Employee ID).' });
    }

    const rows = await db.query(
      `SELECT e.employee_id, e.hr_id, e.team_id, e.team_lead_id, e.first_name, e.last_name,
              e.email, e.phone, e.designation, e.password_hash, e.role, e.status,
              t.name AS team_name, d.name AS department_name, tl.full_name AS team_lead_name
       FROM employees e
       INNER JOIN teams t ON t.id = e.team_id
       INNER JOIN departments d ON d.id = t.department_id
       INNER JOIN team_leads tl ON tl.team_lead_id = e.team_lead_id
       WHERE LOWER(e.email) = LOWER(?)
       LIMIT 1`,
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid Employee ID or password.' });
    }

    const user = rows[0];
    if (user.status !== 'ACTIVE') {
      return res.status(403).json({ error: 'This Employee account is deactivated.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid Employee ID or password.' });
    }

    const token = signAuthToken({
      sub: user.employee_id,
      role: 'EMPLOYEE',
      hr_id: user.hr_id,
      team_id: user.team_id,
    });
    setAuthCookie(res, token);

    return res.status(200).json({
      user: {
        role: 'EMPLOYEE',
        id: user.employee_id,
        employee_id: user.employee_id,
        hr_id: user.hr_id,
        team_id: user.team_id,
        team_lead_id: user.team_lead_id,
        team_name: user.team_name,
        department_name: user.department_name,
        team_lead_name: user.team_lead_name,
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: `${user.first_name} ${user.last_name}`.trim(),
        email: user.email,
        phone: user.phone,
        designation: user.designation,
        status: user.status,
      },
      redirectTo: '/employee_dashboard',
    });
  } catch (err) {
    console.error('[auth/login/employee] Error:', err.message);
    return res.status(500).json({ error: 'Authentication service error.' });
  }
});

// Unified login endpoint (delegates strictly to the 3 role-specific verification rules)
router.post('/login', async (req, res) => {
  try {
    const rawRole = String(req.body?.role || '').toUpperCase();
    const identifier = String(req.body?.loginId || req.body?.email || req.body?.employee_id || req.body?.identifier || '').trim();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email address and password are required.' });
    }
    if (!identifier.includes('@')) {
      return res.status(400).json({ error: 'Please log in using your registered email address only (not User ID).' });
    }

    if (rawRole === 'HR') {
      const email = identifier.toLowerCase();
      const rows = await db.query(
        'SELECT hr_id, full_name, email, password_hash, role, status FROM hr_accounts WHERE LOWER(email) = ? LIMIT 1',
        [email]
      );
      if (rows.length === 0) return res.status(401).json({ error: 'Invalid HR credentials.' });
      const user = rows[0];
      if (user.status !== 'ACTIVE') return res.status(403).json({ error: 'This HR account is deactivated.' });
      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) return res.status(401).json({ error: 'Invalid HR credentials.' });
      const token = signAuthToken({ sub: user.hr_id, role: 'HR', hr_id: user.hr_id });
      setAuthCookie(res, token);
      return res.status(200).json({
        user: { role: 'HR', id: user.hr_id, hr_id: user.hr_id, full_name: user.full_name, name: user.full_name, email: user.email, status: user.status },
        redirectTo: '/hr_dashboard',
      });
    }

    if (rawRole === 'LEAD' || rawRole === 'TEAM_LEAD') {
      const email = identifier.toLowerCase();
      const rows = await db.query(
        `SELECT tl.team_lead_id, tl.hr_id, tl.team_id, tl.full_name, tl.email, tl.phone,
                tl.password_hash, tl.role, tl.status,
                t.name AS team_name, d.name AS department_name
         FROM team_leads tl
         INNER JOIN teams t ON t.id = tl.team_id
         INNER JOIN departments d ON d.id = t.department_id
         WHERE LOWER(tl.email) = LOWER(?)
         LIMIT 1`,
        [email]
      );
      if (rows.length === 0) return res.status(401).json({ error: 'Invalid Team Lead credentials.' });
      const user = rows[0];
      if (user.status !== 'ACTIVE') return res.status(403).json({ error: 'This Team Lead account is deactivated.' });
      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) return res.status(401).json({ error: 'Invalid Team Lead credentials.' });
      const token = signAuthToken({ sub: user.team_lead_id, role: 'TEAM_LEAD', hr_id: user.hr_id, team_id: user.team_id });
      setAuthCookie(res, token);
      return res.status(200).json({
        user: {
          role: 'TEAM_LEAD',
          id: user.team_lead_id,
          team_lead_id: user.team_lead_id,
          hr_id: user.hr_id,
          team_id: user.team_id,
          team_name: user.team_name,
          department_name: user.department_name,
          full_name: user.full_name,
          name: user.full_name,
          email: user.email,
          phone: user.phone,
          status: user.status,
        },
        redirectTo: '/team_lead_dashboard',
      });
    }

    if (rawRole === 'EMPLOYEE') {
      const email = identifier.toLowerCase();
      const rows = await db.query(
        `SELECT e.employee_id, e.hr_id, e.team_id, e.team_lead_id, e.first_name, e.last_name,
                e.email, e.phone, e.designation, e.password_hash, e.role, e.status,
                t.name AS team_name, d.name AS department_name, tl.full_name AS team_lead_name
         FROM employees e
         INNER JOIN teams t ON t.id = e.team_id
         INNER JOIN departments d ON d.id = t.department_id
         INNER JOIN team_leads tl ON tl.team_lead_id = e.team_lead_id
         WHERE LOWER(e.email) = LOWER(?)
         LIMIT 1`,
        [email]
      );
      if (rows.length === 0) return res.status(401).json({ error: 'Invalid Employee ID or password.' });
      const user = rows[0];
      if (user.status !== 'ACTIVE') return res.status(403).json({ error: 'This Employee account is deactivated.' });
      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) return res.status(401).json({ error: 'Invalid Employee ID or password.' });
      const token = signAuthToken({ sub: user.employee_id, role: 'EMPLOYEE', hr_id: user.hr_id, team_id: user.team_id });
      setAuthCookie(res, token);
      const fullName = `${user.first_name} ${user.last_name}`.trim();
      return res.status(200).json({
        user: {
          role: 'EMPLOYEE',
          id: user.employee_id,
          employee_id: user.employee_id,
          hr_id: user.hr_id,
          team_id: user.team_id,
          team_lead_id: user.team_lead_id,
          team_name: user.team_name,
          department_name: user.department_name,
          team_lead_name: user.team_lead_name,
          first_name: user.first_name,
          last_name: user.last_name,
          full_name: fullName,
          name: fullName,
          email: user.email,
          phone: user.phone,
          designation: user.designation,
          status: user.status,
        },
        redirectTo: '/employee_dashboard',
      });
    }

    return res.status(400).json({ error: 'Please select a valid role portal (HR, TEAM_LEAD, or EMPLOYEE).' });
  } catch (err) {
    console.error('[auth/login] Error:', err.message);
    return res.status(500).json({ error: 'Authentication service error.' });
  }
});

// Get currently authenticated user (always verified against MySQL)
router.get('/me', authenticateJWT, (req, res) => {
  return res.status(200).json({ user: req.user });
});

// Logout
router.post('/logout', (_req, res) => {
  clearAuthCookie(res);
  return res.status(200).json({ message: 'Logged out successfully.' });
});

module.exports = router;
