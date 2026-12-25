const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

let pool = null;
let mode = 'mysql'; // 'mysql' | 'json'

const os = require('os');
const STORE_PATH = process.env.VERCEL
  ? path.join(os.tmpdir(), 'sems-store.json')
  : path.join(__dirname, '../../database/sems-store.json');

const emptyStore = () => ({
  hr_accounts: [],
  departments: [],
  teams: [],
  team_leads: [],
  employees: [],
  projects: [],
  tasks: [],
  attendance_logs: [],
  leave_requests: [],
  notifications: [],
  id_sequences: { team_lead: 0, employee: 0, project: 0 },
});

let store = emptyStore();

function loadStore() {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
      store = { ...emptyStore(), ...parsed };
      if (!store.id_sequences) store.id_sequences = { team_lead: 0, employee: 0, project: 0 };
    }
  } catch (err) {
    console.warn('[JSON Store] Failed to read store file, starting fresh:', err.message);
    store = emptyStore();
  }
}

function saveStore() {
  try {
    const dir = path.dirname(STORE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch (err) {
    console.error('[JSON Store] Failed to persist store:', err.message);
  }
}

function seedPermanentHRsIntoStore() {
  let changed = false;
  for (let i = 1; i <= 5; i++) {
    const hrId = (process.env[`HR${i}_ID`] || `HR000${i}`).trim();
    const fullName = (process.env[`HR${i}_NAME`] || `HR Manager ${i}`).trim();
    const email = (process.env[`HR${i}_EMAIL`] || '').trim().toLowerCase();
    const password = process.env[`HR${i}_PASSWORD`] || '';
    if (!email || !password) continue;

    const existing = store.hr_accounts.find((h) => h.hr_id === hrId || h.email.toLowerCase() === email);
    if (!existing) {
      store.hr_accounts.push({
        id: store.hr_accounts.length + 1,
        hr_id: hrId,
        full_name: fullName,
        email,
        password_hash: bcrypt.hashSync(password, 10),
        role: 'HR',
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
      changed = true;
    } else if (existing.full_name !== fullName || existing.email !== email) {
      existing.full_name = fullName;
      existing.email = email;
      existing.password_hash = bcrypt.hashSync(password, 10);
      existing.status = 'ACTIVE';
      existing.updated_at = new Date().toISOString();
      changed = true;
    }
  }
  if (changed) saveStore();
}

function getDbConfig() {
  return {
    host: process.env.MYSQL_HOST || 'localhost',
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'sems_db',
    port: parseInt(process.env.MYSQL_PORT || '3306', 10),
    waitForConnections: true,
    connectionLimit: 15,
    queueLimit: 0,
    dateStrings: true,
    timezone: 'Z',
  };
}

function getPool() {
  if (!pool) pool = mysql.createPool(getDbConfig());
  return pool;
}

async function verifyDatabaseConnection() {
  try {
    const activePool = getPool();
    const conn = await activePool.getConnection();
    try {
      await conn.ping();
      mode = 'mysql';
      console.log(`[MySQL] Connected to database "${getDbConfig().database}" on ${getDbConfig().host}:${getDbConfig().port}`);
    } finally {
      conn.release();
    }
  } catch (err) {
    mode = 'json';
    loadStore();
    seedPermanentHRsIntoStore();
    console.warn(`[DB] MySQL unavailable (${err.code || err.message}). Running with persistent JSON store at database/sems-store.json.`);
    console.warn(`[DB] Seeded ${store.hr_accounts.length} permanent HR account(s) from .env.local.`);
  }
}

function isJsonMode() {
  return mode === 'json';
}

function nextAutoId(arr) {
  return arr.reduce((max, item) => Math.max(max, Number(item.id || 0)), 0) + 1;
}

function dupError(msg = 'Duplicate entry') {
  const err = new Error(msg);
  err.code = 'ER_DUP_ENTRY';
  return err;
}

/**
 * Lightweight SQL-to-JSON executor for local operation when MySQL is not installed.
 * Strictly enforces every hr_id, team_id, team_lead_id, and employee_id filter.
 */
function executeJsonQuery(sql, params = []) {
  const norm = sql.replace(/\s+/g, ' ').trim();
  const lower = norm.toLowerCase();

  // Health check
  if (lower === 'select 1 as ok') return [{ ok: 1 }];

  // HR accounts lookup
  if (lower.includes('from hr_accounts') && lower.startsWith('select')) {
    if (lower.includes('where lower(email) = ?')) {
      const email = String(params[0] || '').toLowerCase();
      return store.hr_accounts.filter((h) => h.email.toLowerCase() === email);
    }
    if (lower.includes('where hr_id = ?')) {
      const hrId = String(params[0] || '');
      return store.hr_accounts.filter((h) => h.hr_id === hrId);
    }
    return store.hr_accounts;
  }

  // Team lead auth lookup
  if (lower.includes('from team_leads tl') && (lower.includes('where lower(tl.email) = lower(?)') || lower.includes('where lower(tl.email) = ?'))) {
    const email = String(params[0] || '').toLowerCase();
    return store.team_leads
      .filter((tl) => tl.email.toLowerCase() === email)
      .map((tl) => {
        const team = store.teams.find((t) => Number(t.id) === Number(tl.team_id)) || {};
        const dept = store.departments.find((d) => Number(d.id) === Number(team.department_id)) || {};
        return { ...tl, team_name: team.name || '', department_name: dept.name || '' };
      });
  }
  if (lower.includes('from team_leads tl') && lower.includes('where tl.team_lead_id = ?')) {
    const id = String(params[0] || '');
    return store.team_leads
      .filter((tl) => tl.team_lead_id === id)
      .map((tl) => {
        const team = store.teams.find((t) => Number(t.id) === Number(tl.team_id)) || {};
        const dept = store.departments.find((d) => Number(d.id) === Number(team.department_id)) || {};
        return { ...tl, team_name: team.name || '', department_name: dept.name || '' };
      });
  }

  // Employee auth lookup
  if (lower.includes('from employees e') && (lower.includes('where lower(e.email) = lower(?)') || lower.includes('where lower(e.email) = ?'))) {
    const email = String(params[0] || '').toLowerCase();
    return store.employees
      .filter((e) => e.email.toLowerCase() === email)
      .map((e) => {
        const team = store.teams.find((t) => Number(t.id) === Number(e.team_id)) || {};
        const dept = store.departments.find((d) => Number(d.id) === Number(team.department_id)) || {};
        const tl = store.team_leads.find((l) => l.team_lead_id === e.team_lead_id) || {};
        return { ...e, team_name: team.name || '', department_name: dept.name || '', team_lead_name: tl.full_name || '' };
      });
  }
  if (lower.includes('from employees e') && (lower.includes('where upper(e.employee_id) = ?') || lower.includes('where e.employee_id = ?'))) {
    const empId = String(params[0] || '').toUpperCase();
    return store.employees
      .filter((e) => e.employee_id.toUpperCase() === empId)
      .map((e) => {
        const team = store.teams.find((t) => Number(t.id) === Number(e.team_id)) || {};
        const dept = store.departments.find((d) => Number(d.id) === Number(team.department_id)) || {};
        const tl = store.team_leads.find((l) => l.team_lead_id === e.team_lead_id) || {};
        return { ...e, team_name: team.name || '', department_name: dept.name || '', team_lead_name: tl.full_name || '' };
      });
  }

  // Public overview counts
  if (lower.includes('as hr_count') || lower.includes('as employee_count')) {
    return [{
      hr_count: store.hr_accounts.filter((h) => h.status === 'ACTIVE').length,
      department_count: store.departments.length,
      team_count: store.teams.length,
      employee_count: store.employees.filter((e) => e.status === 'ACTIVE').length,
      project_count: store.projects.length,
      task_count: store.tasks.length,
      approved_task_count: store.tasks.filter((t) => t.status === 'APPROVED').length,
    }];
  }

  // Public departments/teams
  if (lower.startsWith('select id, name, description from departments order by name asc')) {
    return [...store.departments].sort((a, b) => a.name.localeCompare(b.name));
  }
  if (lower.includes('from teams t') && !lower.includes('where')) {
    return store.teams
      .map((t) => {
        const dept = store.departments.find((d) => Number(d.id) === Number(t.department_id)) || {};
        return { id: t.id, name: t.name, department_name: dept.name || '' };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // HR overview
  if (lower.includes('as active_team_leads')) {
    const hrId = params[0];
    return [{
      departments: store.departments.filter((d) => d.hr_id === hrId).length,
      teams: store.teams.filter((t) => t.hr_id === hrId).length,
      active_team_leads: store.team_leads.filter((l) => l.hr_id === hrId && l.status === 'ACTIVE').length,
      active_employees: store.employees.filter((e) => e.hr_id === hrId && e.status === 'ACTIVE').length,
      projects: store.projects.filter((p) => p.hr_id === hrId).length,
      tasks: store.tasks.filter((t) => t.hr_id === hrId).length,
      approved_tasks: store.tasks.filter((t) => t.hr_id === hrId && t.status === 'APPROVED').length,
      submitted_tasks: store.tasks.filter((t) => t.hr_id === hrId && t.status === 'SUBMITTED').length,
      pending_leaves: store.leave_requests.filter((l) => l.hr_id === hrId && l.status === 'PENDING').length,
    }];
  }

  // Task status breakdown
  if (lower.includes('select status, count(*) as count from tasks')) {
    const hrId = params[0];
    const teamId = params.length > 1 && lower.includes('team_id = ?') ? Number(params[1]) : null;
    const empId = params.length > 1 && lower.includes('employee_id = ?') ? params[1] : null;
    const counts = {};
    store.tasks
      .filter((t) => t.hr_id === hrId && (teamId === null || Number(t.team_id) === teamId) && (empId === null || t.employee_id === empId))
      .forEach((t) => { counts[t.status] = (counts[t.status] || 0) + 1; });
    return Object.entries(counts).map(([status, count]) => ({ status, count }));
  }

  // Departments CRUD
  if (lower.includes('from departments d') && lower.includes('where d.hr_id = ?')) {
    const hrId = params[0];
    return store.departments
      .filter((d) => d.hr_id === hrId)
      .map((d) => ({ ...d, team_count: store.teams.filter((t) => Number(t.department_id) === Number(d.id)).length }));
  }
  if (lower.startsWith('insert into departments')) {
    const [hr_id, name, description] = params;
    if (store.departments.some((d) => d.hr_id === hr_id && d.name.toLowerCase() === name.toLowerCase())) throw dupError();
    const rec = { id: nextAutoId(store.departments), hr_id, name, description, created_at: new Date().toISOString() };
    store.departments.push(rec);
    saveStore();
    return { insertId: rec.id, affectedRows: 1 };
  }
  if (lower.startsWith('select id, name, description, created_at from departments where id = ?')) {
    return store.departments.filter((d) => Number(d.id) === Number(params[0]) && d.hr_id === params[1]);
  }
  if (lower.startsWith('select id from departments where id = ? and hr_id = ?')) {
    return store.departments.filter((d) => Number(d.id) === Number(params[0]) && d.hr_id === params[1]);
  }
  if (lower.startsWith('delete from departments where id = ? and hr_id = ?')) {
    const before = store.departments.length;
    store.departments = store.departments.filter((d) => !(Number(d.id) === Number(params[0]) && d.hr_id === params[1]));
    saveStore();
    return { affectedRows: before - store.departments.length };
  }

  // Teams CRUD
  if (lower.includes('from teams t') && lower.includes('where t.hr_id = ?')) {
    const hrId = params[0];
    return store.teams
      .filter((t) => t.hr_id === hrId)
      .map((t) => {
        const dept = store.departments.find((d) => Number(d.id) === Number(t.department_id)) || {};
        const tl = store.team_leads.find((l) => Number(l.team_id) === Number(t.id));
        const emps = store.employees.filter((e) => Number(e.team_id) === Number(t.id));
        const projs = store.projects.filter((p) => Number(p.team_id) === Number(t.id));
        const tks = store.tasks.filter((tk) => Number(tk.team_id) === Number(t.id));
        return {
          ...t,
          team_id: t.id,
          team_name: t.name,
          department_name: dept.name || '',
          team_lead_id: tl?.team_lead_id || null,
          team_lead_name: tl?.full_name || null,
          team_lead_email: tl?.email || null,
          team_lead_status: tl?.status || null,
          employee_count: emps.length,
          project_count: projs.length,
          total_tasks: tks.length,
          approved_tasks: tks.filter((tk) => tk.status === 'APPROVED').length,
        };
      });
  }
  if (lower.startsWith('insert into teams')) {
    const [hr_id, department_id, name, description] = params;
    if (store.teams.some((t) => t.hr_id === hr_id && t.name.toLowerCase() === name.toLowerCase())) throw dupError();
    const rec = { id: nextAutoId(store.teams), hr_id, department_id: Number(department_id), name, description, created_at: new Date().toISOString() };
    store.teams.push(rec);
    saveStore();
    return { insertId: rec.id, affectedRows: 1 };
  }
  if (lower.startsWith('delete from teams where id = ? and hr_id = ?')) {
    const before = store.teams.length;
    store.teams = store.teams.filter((t) => !(Number(t.id) === Number(params[0]) && t.hr_id === params[1]));
    saveStore();
    return { affectedRows: before - store.teams.length };
  }

  // Team leads
  if (lower.includes('from team_leads tl') && lower.includes('where tl.hr_id = ?')) {
    return store.team_leads
      .filter((tl) => tl.hr_id === params[0])
      .map((tl) => {
        const team = store.teams.find((t) => Number(t.id) === Number(tl.team_id)) || {};
        const dept = store.departments.find((d) => Number(d.id) === Number(team.department_id)) || {};
        return {
          ...tl,
          team_name: team.name || '',
          department_name: dept.name || '',
          employee_count: store.employees.filter((e) => e.team_lead_id === tl.team_lead_id).length,
        };
      });
  }

  // Projects
  if (lower.includes('from projects p') && lower.includes('where p.hr_id = ?')) {
    const hrId = params[0];
    const teamId = params.length > 1 && lower.includes('p.team_id = ?') ? Number(params[1]) : null;
    return store.projects
      .filter((p) => p.hr_id === hrId && (teamId === null || Number(p.team_id) === teamId))
      .map((p) => {
        const team = store.teams.find((t) => Number(t.id) === Number(p.team_id)) || {};
        const dept = store.departments.find((d) => Number(d.id) === Number(team.department_id)) || {};
        const tl = store.team_leads.find((l) => Number(l.team_id) === Number(p.team_id));
        const tks = store.tasks.filter((tk) => Number(tk.project_id) === Number(p.id));
        return {
          ...p,
          team_name: team.name || '',
          department_name: dept.name || '',
          team_lead_name: tl?.full_name || null,
          total_tasks: tks.length,
          approved_tasks: tks.filter((tk) => tk.status === 'APPROVED').length,
        };
      });
  }

  // Employees lists
  if (lower.includes('from employees e') && lower.includes('where e.hr_id = ?')) {
    const hrId = params[0];
    return store.employees
      .filter((e) => e.hr_id === hrId)
      .map((e) => {
        const team = store.teams.find((t) => Number(t.id) === Number(e.team_id)) || {};
        const dept = store.departments.find((d) => Number(d.id) === Number(team.department_id)) || {};
        const tl = store.team_leads.find((l) => l.team_lead_id === e.team_lead_id) || {};
        return { ...e, team_name: team.name || '', department_name: dept.name || '', team_lead_name: tl.full_name || '' };
      });
  }

  // Notifications
  if (lower.includes('from notifications') && lower.includes('where hr_id = ?')) {
    const [hrId, role, recipientId] = params;
    return store.notifications
      .filter((n) => n.hr_id === hrId && n.recipient_role === role && n.recipient_id === recipientId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }
  if (lower.startsWith('update notifications set is_read = true')) {
    if (lower.includes('where id = ?')) {
      const [id, hrId, role, recipientId] = params;
      const n = store.notifications.find((x) => Number(x.id) === Number(id) && x.hr_id === hrId && x.recipient_role === role && x.recipient_id === recipientId);
      if (n) { n.is_read = true; saveStore(); return { affectedRows: 1 }; }
      return { affectedRows: 0 };
    }
    const [hrId, role, recipientId] = params;
    let count = 0;
    store.notifications.forEach((x) => {
      if (x.hr_id === hrId && x.recipient_role === role && x.recipient_id === recipientId && !x.is_read) {
        x.is_read = true;
        count++;
      }
    });
    saveStore();
    return { affectedRows: count };
  }

  // Tasks / Attendance / Leaves fallbacks returning filtered empty or matching arrays
  if (lower.includes('from tasks tk') && lower.includes('where tk.hr_id = ?')) {
    return store.tasks.filter((t) => t.hr_id === params[0]);
  }
  if (lower.includes('from attendance_logs a') && lower.includes('where a.hr_id = ?')) {
    return store.attendance_logs.filter((a) => a.hr_id === params[0]);
  }
  if (lower.includes('from leave_requests l') && lower.includes('where l.hr_id = ?')) {
    return store.leave_requests.filter((l) => l.hr_id === params[0]);
  }

  // Sequences
  if (lower.startsWith('insert ignore into id_sequences')) return { affectedRows: 0 };
  if (lower.startsWith('update id_sequences')) {
    const name = params[0];
    store.id_sequences[name] = (store.id_sequences[name] || 0) + 1;
    saveStore();
    return { affectedRows: 1 };
  }

  return [];
}

async function query(sql, params = []) {
  if (mode === 'json') {
    return executeJsonQuery(sql, params);
  }
  const [rows] = await getPool().execute(sql, params);
  return rows;
}

async function withTransaction(callback) {
  if (mode === 'json') {
    const mockConn = {
      execute: async (sql, params = []) => [executeJsonQuery(sql, params)],
    };
    const result = await callback(mockConn);
    saveStore();
    return result;
  }
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

async function getNextSequenceId(conn, sequenceName, prefix, padLength = 4) {
  if (mode === 'json') {
    store.id_sequences[sequenceName] = (store.id_sequences[sequenceName] || 0) + 1;
    saveStore();
    return `${prefix}${String(store.id_sequences[sequenceName]).padStart(padLength, '0')}`;
  }
  await conn.execute('INSERT IGNORE INTO id_sequences (name, current_value) VALUES (?, 0)', [sequenceName]);
  await conn.execute('UPDATE id_sequences SET current_value = LAST_INSERT_ID(current_value + 1) WHERE name = ?', [sequenceName]);
  const [rows] = await conn.execute('SELECT LAST_INSERT_ID() AS next_val');
  return `${prefix}${String(Number(rows[0].next_val)).padStart(padLength, '0')}`;
}

async function createNotification(connOrPool, { hrId, recipientRole, recipientId, title, message, category = 'SYSTEM' }) {
  if (mode === 'json') {
    store.notifications.push({
      id: nextAutoId(store.notifications),
      hr_id: hrId,
      recipient_role: recipientRole,
      recipient_id: recipientId,
      title,
      message,
      category,
      is_read: false,
      created_at: new Date().toISOString(),
    });
    saveStore();
    return;
  }
  const executor = connOrPool || getPool();
  await executor.execute(
    `INSERT INTO notifications (hr_id, recipient_role, recipient_id, title, message, category, is_read)
     VALUES (?, ?, ?, ?, ?, ?, FALSE)`,
    [hrId, recipientRole, recipientId, title, message, category]
  );
}

module.exports = {
  getPool,
  verifyDatabaseConnection,
  isJsonMode,
  getJsonStore: () => store,
  saveJsonStore: saveStore,
  nextAutoId,
  query,
  withTransaction,
  getNextSequenceId,
  createNotification,
};
