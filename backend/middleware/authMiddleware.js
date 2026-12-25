const jwt = require('jsonwebtoken');
const db = require('../config/db');

const COOKIE_NAME = 'sems_token';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET environment variable must be set (minimum 16 characters).');
  }
  return secret;
}

function signAuthToken(payload) {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
}

function setAuthCookie(res, token) {
  const isSecure = process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production';
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
  });
}

/**
 * 1) authenticateJWT
 * Verifies the JWT from HTTP-only cookie (or Bearer header) AND queries MySQL
 * to confirm the account still exists and is ACTIVE.
 * Populates req.user strictly from database records.
 */
async function authenticateJWT(req, res, next) {
  try {
    const cookieToken = req.cookies?.[COOKIE_NAME];
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : null;
    const token = cookieToken || bearerToken;

    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, getJwtSecret());
    } catch {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }

    if (!decoded || !decoded.role || !decoded.sub) {
      return res.status(401).json({ error: 'Malformed session token.' });
    }

    if (decoded.role === 'HR') {
      const rows = await db.query(
        'SELECT hr_id, full_name, email, role, status FROM hr_accounts WHERE hr_id = ? LIMIT 1',
        [decoded.sub]
      );
      if (rows.length === 0) {
        clearAuthCookie(res);
        return res.status(401).json({ error: 'HR account no longer exists.' });
      }
      const acc = rows[0];
      if (acc.status !== 'ACTIVE') {
        clearAuthCookie(res);
        return res.status(403).json({ error: 'HR account is deactivated.' });
      }
      req.user = {
        role: 'HR',
        id: acc.hr_id,
        hr_id: acc.hr_id,
        full_name: acc.full_name,
        email: acc.email,
        status: acc.status,
      };
      return next();
    }

    if (decoded.role === 'TEAM_LEAD') {
      const rows = await db.query(
        `SELECT tl.team_lead_id, tl.hr_id, tl.team_id, tl.full_name, tl.email, tl.phone, tl.role, tl.status,
                t.name AS team_name, d.name AS department_name
         FROM team_leads tl
         INNER JOIN teams t ON t.id = tl.team_id
         INNER JOIN departments d ON d.id = t.department_id
         WHERE tl.team_lead_id = ? LIMIT 1`,
        [decoded.sub]
      );
      if (rows.length === 0) {
        clearAuthCookie(res);
        return res.status(401).json({ error: 'Team Lead account no longer exists.' });
      }
      const acc = rows[0];
      if (acc.status !== 'ACTIVE') {
        clearAuthCookie(res);
        return res.status(403).json({ error: 'Team Lead account is deactivated.' });
      }
      req.user = {
        role: 'TEAM_LEAD',
        id: acc.team_lead_id,
        team_lead_id: acc.team_lead_id,
        hr_id: acc.hr_id,
        team_id: acc.team_id,
        team_name: acc.team_name,
        department_name: acc.department_name,
        full_name: acc.full_name,
        email: acc.email,
        phone: acc.phone,
        status: acc.status,
      };
      return next();
    }

    if (decoded.role === 'EMPLOYEE') {
      const rows = await db.query(
        `SELECT e.employee_id, e.hr_id, e.team_id, e.team_lead_id, e.first_name, e.last_name,
                e.email, e.phone, e.designation, e.role, e.status,
                t.name AS team_name, d.name AS department_name, tl.full_name AS team_lead_name
         FROM employees e
         INNER JOIN teams t ON t.id = e.team_id
         INNER JOIN departments d ON d.id = t.department_id
         INNER JOIN team_leads tl ON tl.team_lead_id = e.team_lead_id
         WHERE e.employee_id = ? LIMIT 1`,
        [decoded.sub]
      );
      if (rows.length === 0) {
        clearAuthCookie(res);
        return res.status(401).json({ error: 'Employee account no longer exists.' });
      }
      const acc = rows[0];
      if (acc.status !== 'ACTIVE') {
        clearAuthCookie(res);
        return res.status(403).json({ error: 'Employee account is deactivated.' });
      }
      req.user = {
        role: 'EMPLOYEE',
        id: acc.employee_id,
        employee_id: acc.employee_id,
        hr_id: acc.hr_id,
        team_id: acc.team_id,
        team_lead_id: acc.team_lead_id,
        team_name: acc.team_name,
        department_name: acc.department_name,
        team_lead_name: acc.team_lead_name,
        first_name: acc.first_name,
        last_name: acc.last_name,
        full_name: `${acc.first_name} ${acc.last_name}`.trim(),
        email: acc.email,
        phone: acc.phone,
        designation: acc.designation,
        status: acc.status,
      };
      return next();
    }

    return res.status(403).json({ error: 'Unsupported user role.' });
  } catch (err) {
    console.error('[authenticateJWT] Error:', err.message);
    return res.status(500).json({ error: 'Authentication verification failed.' });
  }
}

/**
 * 2) authorizeRole(...allowedRoles)
 * Strictly limits endpoint access to specified roles.
 */
function authorizeRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden. Requires role: ${allowedRoles.join(' or ')}.`,
      });
    }
    return next();
  };
}

/**
 * 3) enforceOwnership
 * Attaches req.scope strictly from the verified DB user record and blocks
 * attempts to pass another tenant's identifiers via body/query/params.
 */
function enforceOwnership(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  req.scope = {
    hrId: req.user.hr_id,
    teamId: req.user.team_id || null,
    teamLeadId: req.user.team_lead_id || null,
    employeeId: req.user.employee_id || null,
  };

  // Block explicit cross-tenant hr_id spoofing
  const suppliedHrId = req.body?.hr_id || req.query?.hr_id || req.params?.hr_id;
  if (suppliedHrId && String(suppliedHrId).toUpperCase() !== String(req.scope.hrId).toUpperCase()) {
    return res.status(403).json({ error: 'Forbidden: cross-tenant HR access denied.' });
  }

  // Team Leads cannot spoof another team_id or team_lead_id
  if (req.user.role === 'TEAM_LEAD') {
    const suppliedTeamId = req.body?.team_id || req.query?.team_id;
    if (suppliedTeamId && Number(suppliedTeamId) !== Number(req.scope.teamId)) {
      return res.status(403).json({ error: 'Forbidden: cannot access another team.' });
    }
    const suppliedTlId = req.body?.team_lead_id || req.query?.team_lead_id;
    if (suppliedTlId && String(suppliedTlId).toUpperCase() !== String(req.scope.teamLeadId).toUpperCase()) {
      return res.status(403).json({ error: 'Forbidden: cannot act on behalf of another Team Lead.' });
    }
  }

  // Employees cannot spoof another employee_id
  if (req.user.role === 'EMPLOYEE') {
    const suppliedEmpId = req.body?.employee_id || req.query?.employee_id;
    if (suppliedEmpId && String(suppliedEmpId).toUpperCase() !== String(req.scope.employeeId).toUpperCase()) {
      return res.status(403).json({ error: 'Forbidden: cannot access another employee record.' });
    }
  }

  return next();
}

module.exports = {
  COOKIE_NAME,
  signAuthToken,
  setAuthCookie,
  clearAuthCookie,
  authenticateJWT,
  authorizeRole,
  enforceOwnership,
};
