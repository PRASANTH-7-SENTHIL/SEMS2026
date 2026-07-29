const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

let pool = null;
let useMock = false;

function logAction(sql, params = [], result = null) {
  try {
    const logPath = path.join(__dirname, '../../database/actions.log');
    const queryStr = sql.trim().toLowerCase();
    if (queryStr.startsWith('insert') || queryStr.startsWith('update') || queryStr.startsWith('delete')) {
      const timeStr = new Date().toISOString();
      const paramStr = JSON.stringify(params);
      let logMsg = `[${timeStr}] ACTION: ${sql.trim().replace(/\s+/g, ' ')} | PARAMS: ${paramStr}`;
      if (result) {
        if (result.insertId) logMsg += ` | INSERT_ID: ${result.insertId}`;
        if (result.rowCount !== undefined) logMsg += ` | AFFECTED_ROWS: ${result.rowCount}`;
      }
      fs.appendFileSync(logPath, logMsg + '\n');
    }
  } catch (e) {
    console.error('Failed to write action log:', e.message);
  }
}

// Mock database store with persistent file storage
const DB_FILE_PATH = path.join(__dirname, '../../database/mock-db-data.json');

const mockDb = {
  hr_users: [],
  teams: [],
  team_leads: [],
  employees: [],
  tasks: [],
  attendance: [],
  leave_requests: [],
  notifications: [],
  departments: [],
  announcements: [],
  deleted_logs: []
};

function loadMockDbFromDisk() {
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const data = fs.readFileSync(DB_FILE_PATH, 'utf8');
      const parsed = JSON.parse(data);
      Object.keys(parsed).forEach(k => {
        if (Array.isArray(parsed[k]) && parsed[k].length > 0) {
          mockDb[k] = parsed[k];
        }
      });
    }
  } catch (e) {
    console.error('Failed to load persistent mock DB:', e.message);
  }
}

function saveMockDbToDisk() {
  try {
    const dir = path.dirname(DB_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(mockDb, null, 2), 'utf8');
  } catch (e) {
    console.error('Failed to save mock DB:', e.message);
  }
}

// Automatically load persistent data on startup
loadMockDbFromDisk();

async function seedHRUsers(queryFn) {
  const hrSeeds = [
    { hr_id: 'HR0001', name: 'Prasanth', email: 'hr1@gmail.com', password: '@hr10000' },
    { hr_id: 'HR0002', name: 'Rahul', email: 'hr2@gmail.com', password: '@hr20000' },
    { hr_id: 'HR0003', name: 'Rohit', email: 'hr3@gmail.com', password: '@hr30000' },
    { hr_id: 'HR0004', name: 'Kohli', email: 'hr4@gmail.com', password: '@hr40000' },
    { hr_id: 'HR0005', name: 'Dhoni', email: 'hr5@gmail.com', password: '@hr50000' }
  ];

  for (const hr of hrSeeds) {
    if (useMock) {
      const exists = mockDb.hr_users.some(u => u.hr_id === hr.hr_id || u.email === hr.email);
      if (!exists) {
        const passwordHash = await bcrypt.hash(hr.password, 10);
        mockDb.hr_users.push({
          id: mockDb.hr_users.length + 1,
          hr_id: hr.hr_id,
          name: hr.name,
          email: hr.email,
          password: passwordHash,
          role: 'HR',
          status: 'Active',
          created_at: new Date(),
          updated_at: new Date()
        });
      }
    } else {
      const [rows] = await queryFn('SELECT id FROM hr_users WHERE hr_id = ? OR email = ?', [hr.hr_id, hr.email]);
      if (rows.length === 0) {
        const passwordHash = await bcrypt.hash(hr.password, 10);
        await queryFn(
          'INSERT INTO hr_users (hr_id, name, email, password, role, status) VALUES (?, ?, ?, ?, ?, ?)',
          [hr.hr_id, hr.name, hr.email, passwordHash, 'HR', 'Active']
        );
      }
    }
  }
}

async function initializeDatabase() {
  const host = process.env.MYSQL_HOST || 'localhost';
  const user = process.env.MYSQL_USER || 'root';
  const password = process.env.MYSQL_PASSWORD || '';
  const database = process.env.MYSQL_DATABASE || 'employee_management_system';
  const port = parseInt(process.env.MYSQL_PORT || '3306', 10);

  try {
    // Try connecting to MySQL without database first, to create database if missing
    const connection = await mysql.createConnection({ host, user, password, port });
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\``);
    await connection.end();

    // Now connect with pool
    pool = mysql.createPool({
      host,
      user,
      password,
      database,
      port,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    console.log(`Connected to MySQL database: ${database}`);

    // Create Tables
    await pool.query(`
      CREATE TABLE IF NOT EXISTS hr_users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        hr_id VARCHAR(50) UNIQUE NOT NULL,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'HR',
        status VARCHAR(20) DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) UNIQUE NOT NULL,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS teams (
        team_id INT AUTO_INCREMENT PRIMARY KEY,
        team_name VARCHAR(255) UNIQUE NOT NULL,
        department VARCHAR(100) NOT NULL,
        description TEXT,
        created_by_hr VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS team_leads (
        id INT AUTO_INCREMENT PRIMARY KEY,
        team_lead_id VARCHAR(50) UNIQUE NOT NULL,
        team_name VARCHAR(255) NOT NULL,
        full_name VARCHAR(100) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        phone VARCHAR(20),
        login_id VARCHAR(100) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) DEFAULT 'TEAM_LEAD',
        status VARCHAR(20) DEFAULT 'Active',
        created_by_hr VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS employees (
        id INT AUTO_INCREMENT PRIMARY KEY,
        emp_id VARCHAR(50) UNIQUE NOT NULL,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        designation VARCHAR(100) NOT NULL,
        department VARCHAR(100) NOT NULL,
        team_name VARCHAR(255),
        phone VARCHAR(20),
        status VARCHAR(20) DEFAULT 'Active',
        password VARCHAR(255) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    try {
      await pool.query('ALTER TABLE employees ADD COLUMN password VARCHAR(255) NULL');
    } catch (e) {
      // Column might already exist
    }

    await pool.query(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        assigned_to VARCHAR(50) NOT NULL,
        assigned_by VARCHAR(50) NOT NULL,
        status VARCHAR(50) DEFAULT 'PENDING',
        progress INT DEFAULT 0,
        deadline DATE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id VARCHAR(50) NOT NULL,
        date DATE NOT NULL,
        check_in TIME NOT NULL,
        check_out TIME,
        working_hours FLOAT,
        status VARCHAR(50) DEFAULT 'PRESENT',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS leave_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id VARCHAR(50) NOT NULL,
        type VARCHAR(50) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        reason TEXT,
        status VARCHAR(50) DEFAULT 'PENDING',
        approved_by VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id VARCHAR(100) NOT NULL,
        message TEXT NOT NULL,
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS announcements (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        content TEXT NOT NULL,
        image_url VARCHAR(255),
        created_by VARCHAR(50),
        target_role VARCHAR(50) DEFAULT 'ALL',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS deleted_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        item_type VARCHAR(50) NOT NULL,
        deleted_id VARCHAR(100) NOT NULL,
        name VARCHAR(255),
        deleted_by VARCHAR(100) DEFAULT 'HR Admin',
        reason TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Seed HR Users
    const queryFn = async (sql, params) => {
      return await pool.query(sql, params);
    };
    await seedHRUsers(queryFn);

  } catch (error) {
    console.warn('MySQL DB initialization failed, switching to live in-memory mock store:', error.message);
    useMock = true;
    // Seed HR mock data
    await seedHRUsers();
  }
}

// Unified query wrapper
async function query(sql, params = []) {
  if (useMock) {
    const mockRes = await executeMockQuery(sql, params);
    logAction(sql, params, mockRes);
    const q = sql.trim().toLowerCase();
    if (q.startsWith('insert') || q.startsWith('update') || q.startsWith('delete')) {
      saveMockDbToDisk();
    }
    return mockRes;
  }
  try {
    const [result] = await pool.query(sql, params);
    let output;
    if (Array.isArray(result)) {
      output = { rows: result, rowCount: result.length };
    } else {
      // For INSERT, UPDATE, DELETE (ResultSetHeader)
      output = {
        rows: [{ id: result.insertId, insertId: result.insertId }],
        rowCount: result.affectedRows,
        insertId: result.insertId
      };
    }
    logAction(sql, params, output);
    return output;
  } catch (err) {
    console.error('MySQL Query Execution error, falling back to mock:', err.message);
    // Dynamic failover to mock if mysql pool goes down
    useMock = true;
    return await executeMockQuery(sql, params);
  }
}

// Simple Mock SQL Interpreter
async function executeMockQuery(sql, params) {
  const queryStr = sql.toLowerCase().replace(/\s+/g, ' ');

  // 1. SELECT FROM hr_users
  if (queryStr.includes('select') && queryStr.includes('from hr_users')) {
    if (params && params.length > 0) {
      const allowedVals = params.map(p => String(p || '').trim().toLowerCase()).filter(Boolean);
      if (allowedVals.length > 0) {
        const match = mockDb.hr_users.filter(u => {
          const uId = String(u.id || '').trim().toLowerCase();
          const uHrId = String(u.hr_id || '').trim().toLowerCase();
          const uEmail = String(u.email || '').trim().toLowerCase();
          return allowedVals.includes(uId) || allowedVals.includes(uHrId) || allowedVals.includes(uEmail);
        });
        return { rows: match, rowCount: match.length };
      }
    }
    return { rows: mockDb.hr_users, rowCount: mockDb.hr_users.length };
  }

  // 2. INSERT INTO hr_users
  if (queryStr.includes('insert into hr_users')) {
    const newUser = {
      id: mockDb.hr_users.length + 1,
      hr_id: params[0],
      name: params[1],
      email: params[2],
      password: params[3],
      role: params[4] || 'HR',
      status: params[5] || 'Active',
      created_at: new Date(),
      updated_at: new Date()
    };
    mockDb.hr_users.push(newUser);
    return { rows: [newUser], rowCount: 1 };
  }

  // SELECT FROM departments
  if (queryStr.includes('select') && queryStr.includes('from departments')) {
    if (queryStr.includes('name =') || queryStr.includes('lower(name) =')) {
      const val = params[0];
      const match = mockDb.departments.filter(d => d.name.toLowerCase() === val.toLowerCase());
      return { rows: match, rowCount: match.length };
    }
    return { rows: mockDb.departments, rowCount: mockDb.departments.length };
  }

  // INSERT INTO departments
  if (queryStr.includes('insert into departments')) {
    const newDept = {
      id: mockDb.departments.length + 1,
      name: params[0],
      description: params[1] || 'Department',
      created_at: new Date()
    };
    mockDb.departments.push(newDept);
    return { rows: [newDept], rowCount: 1 };
  }

  // 3. SELECT FROM teams
  if (queryStr.includes('select') && queryStr.includes('from teams')) {
    let resultRows = mockDb.teams.map(t => {
      const tl = mockDb.team_leads.find(lead => lead.team_name && lead.team_name.toLowerCase() === t.team_name.toLowerCase());
      return {
        id: t.team_id,
        name: t.team_name,
        department_name: t.department,
        lead_full_name: tl ? tl.full_name : null,
        lead_id: tl ? tl.team_lead_id : null,
        team_id: t.team_id,
        team_name: t.team_name,
        department: t.department,
        created_by_hr: t.created_by_hr
      };
    });

    if (queryStr.includes('created_by_hr') && params.length > 0) {
      const allowed = params.map(p => String(p).toLowerCase());
      resultRows = resultRows.filter(t => t.created_by_hr && allowed.includes(String(t.created_by_hr).toLowerCase()));
    }

    if (queryStr.includes('where') && (queryStr.includes('team_name =') || queryStr.includes('lower(team_name) =')) && params[0]) {
      const val = params[0];
      const match = resultRows.filter(t => t.name.toLowerCase() === val.toLowerCase());
      return { rows: match, rowCount: match.length };
    }
    if (queryStr.includes('where') && queryStr.includes('team_id =') && params[0]) {
      const val = params[0];
      const match = resultRows.filter(t => t.id == val);
      return { rows: match, rowCount: match.length };
    }
    return { rows: resultRows, rowCount: resultRows.length };
  }

  // 4. INSERT INTO teams
  if (queryStr.includes('insert into teams')) {
    const newTeam = {
      team_id: mockDb.teams.length + 1,
      team_name: params[0],
      department: params[1],
      description: params[2] || '',
      created_by_hr: params[3] || 'System',
      created_at: new Date()
    };
    mockDb.teams.push(newTeam);
    return { rows: [newTeam], rowCount: 1 };
  }

  // 5. SELECT FROM team_leads
  if (queryStr.includes('select') && queryStr.includes('from team_leads')) {
    let result = [...mockDb.team_leads];

    if (queryStr.includes('created_by_hr') && params.length > 0) {
      const allowed = params.map(p => String(p).toLowerCase());
      allowed.push('hr admin', 'system', 'null', 'undefined');
      result = result.filter(tl => !tl.created_by_hr || allowed.includes(String(tl.created_by_hr).toLowerCase()));
    }

    if (queryStr.includes('login_id =') || queryStr.includes('team_lead_id =') || queryStr.includes('email =')) {
      const val = String(params[0] || '').trim().toLowerCase();
      const match = result.filter(tl => 
        (tl.login_id && String(tl.login_id).trim().toLowerCase() === val) ||
        (tl.team_lead_id && String(tl.team_lead_id).trim().toLowerCase() === val) ||
        (tl.email && String(tl.email).trim().toLowerCase() === val) ||
        (tl.id && String(tl.id) === val)
      );
      return { rows: match, rowCount: match.length };
    }
    return { rows: result, rowCount: result.length };
  }

  // 6. INSERT INTO team_leads
  if (queryStr.includes('insert into team_leads')) {
    const newTL = {
      id: mockDb.team_leads.length + 1,
      team_lead_id: params[0],
      team_name: params[1],
      full_name: params[2],
      email: params[3],
      phone: params[4] || '',
      login_id: params[5],
      password: params[6],
      role: 'TEAM_LEAD',
      status: params[7] || 'Active',
      created_by_hr: params[8] || 'System',
      created_at: new Date()
    };
    mockDb.team_leads.push(newTL);
    return { rows: [newTL], rowCount: 1 };
  }

  // 7. SELECT FROM employees
  // 7. SELECT FROM employees
  if (queryStr.includes('select') && queryStr.includes('from employees')) {
    if (queryStr.includes('emp_id')) {
      const val = String(params[0] || '').trim().toLowerCase();
      const match = mockDb.employees.filter(e => String(e.emp_id || '').trim().toLowerCase() === val);
      return { rows: match, rowCount: match.length };
    }
    if (queryStr.includes('email')) {
      const val = String(params[0] || '').trim().toLowerCase();
      const match = mockDb.employees.filter(e => String(e.email || '').trim().toLowerCase() === val);
      return { rows: match, rowCount: match.length };
    }
    if (queryStr.includes('team_name')) {
      const val = String(params[0] || '').trim().toLowerCase();
      const match = mockDb.employees.filter(e => String(e.team_name || '').trim().toLowerCase() === val);
      return { rows: match, rowCount: match.length };
    }
    return { rows: mockDb.employees, rowCount: mockDb.employees.length };
  }

  // 8. INSERT INTO employees
  if (queryStr.includes('insert into employees')) {
    const newEmp = {
      id: mockDb.employees.length + 1,
      emp_id: params[0],
      first_name: params[1],
      last_name: params[2],
      email: params[3],
      designation: params[4],
      department: params[5],
      team_name: params[6] || null,
      phone: params[7] || '',
      status: 'Active',
      password: params[8] || null,
      created_at: new Date()
    };
    mockDb.employees.push(newEmp);
    return { rows: [newEmp], rowCount: 1 };
  }

  // 9. SELECT FROM tasks
  if (queryStr.includes('select') && queryStr.includes('from tasks')) {
    if (queryStr.includes('assigned_to =')) {
      const val = params[0];
      const match = mockDb.tasks.filter(t => t.assigned_to === val);
      return { rows: match, rowCount: match.length };
    }
    if (queryStr.includes('assigned_by =')) {
      const val = params[0];
      const match = mockDb.tasks.filter(t => t.assigned_by === val);
      return { rows: match, rowCount: match.length };
    }
    return { rows: mockDb.tasks, rowCount: mockDb.tasks.length };
  }

  // 10. INSERT INTO tasks
  if (queryStr.includes('insert into tasks')) {
    const newTask = {
      id: mockDb.tasks.length + 1,
      title: params[0],
      description: params[1] || '',
      assigned_to: params[2],
      assigned_by: params[3],
      status: params[4] || 'PENDING',
      progress: parseInt(params[5] || 0, 10),
      deadline: params[6],
      created_at: new Date(),
      updated_at: new Date()
    };
    mockDb.tasks.push(newTask);
    return { rows: [newTask], rowCount: 1 };
  }

  // 11. SELECT FROM attendance
  if (queryStr.includes('select') && queryStr.includes('from attendance')) {
    return { rows: mockDb.attendance, rowCount: mockDb.attendance.length };
  }

  // 12. INSERT INTO attendance
  if (queryStr.includes('insert into attendance')) {
    const newAtt = {
      id: mockDb.attendance.length + 1,
      employee_id: params[0],
      date: params[1],
      check_in: params[2],
      check_out: params[3] || null,
      working_hours: params[4] || null,
      status: params[5] || 'PRESENT',
      created_at: new Date()
    };
    mockDb.attendance.push(newAtt);
    return { rows: [newAtt], rowCount: 1 };
  }

  // 13. SELECT FROM leave_requests
  if (queryStr.includes('select') && queryStr.includes('from leave_requests')) {
    return { rows: mockDb.leave_requests, rowCount: mockDb.leave_requests.length };
  }

  // 14. INSERT INTO leave_requests
  if (queryStr.includes('insert into leave_requests')) {
    const newLeave = {
      id: mockDb.leave_requests.length + 1,
      employee_id: params[0],
      type: params[1],
      start_date: params[2],
      end_date: params[3],
      reason: params[4] || '',
      status: params[5] || 'PENDING',
      approved_by: params[6] || null,
      created_at: new Date()
    };
    mockDb.leave_requests.push(newLeave);
    return { rows: [newLeave], rowCount: 1 };
  }

  // 15. SELECT FROM notifications
  if (queryStr.includes('select') && queryStr.includes('from notifications')) {
    if (queryStr.includes('user_id =')) {
      const val = params[0];
      const match = mockDb.notifications.filter(n => n.user_id === val);
      return { rows: match, rowCount: match.length };
    }
    return { rows: mockDb.notifications, rowCount: mockDb.notifications.length };
  }

  // 16. INSERT INTO notifications
  if (queryStr.includes('insert into notifications')) {
    const newNotif = {
      id: mockDb.notifications.length + 1,
      user_id: params[0],
      message: params[1],
      is_read: params[2] !== undefined ? params[2] : false,
      created_at: new Date()
    };
    mockDb.notifications.push(newNotif);
    return { rows: [newNotif], rowCount: 1 };
  }

  // SELECT FROM announcements
  if (queryStr.includes('select') && queryStr.includes('from announcements')) {
    let result = [...mockDb.announcements];
    if (queryStr.includes("target_role in ('all', 'employee')")) {
      result = result.filter(a => a.target_role === 'ALL' || a.target_role === 'EMPLOYEE');
    } else if (queryStr.includes("target_role in ('all', 'lead')") || queryStr.includes("target_role in ('all', 'team_lead')")) {
      result = result.filter(a => a.target_role === 'ALL' || a.target_role === 'LEAD' || a.target_role === 'TEAM_LEAD');
    }
    // sort by created_at desc
    result.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    // check limit
    if (queryStr.includes('limit 3')) {
      result = result.slice(0, 3);
    }
    return { rows: result, rowCount: result.length };
  }

  // INSERT INTO announcements
  if (queryStr.includes('insert into announcements')) {
    const newAnn = {
      id: mockDb.announcements.length + 1,
      title: params[0],
      content: params[1],
      image_url: params[2] || null,
      created_by: params[3] || null,
      target_role: params[4] || 'ALL',
      created_at: new Date()
    };
    mockDb.announcements.push(newAnn);
    return { rows: [newAnn], rowCount: 1 };
  }

  // DELETE FROM teams
  if (queryStr.includes('delete from teams')) {
    const val = params[0];
    const initialLen = mockDb.teams.length;
    mockDb.teams = mockDb.teams.filter(t => t.team_id != val && String(t.team_name).toLowerCase() !== String(val).toLowerCase());
    return { rows: [], rowCount: initialLen - mockDb.teams.length };
  }

  // DELETE FROM team_leads
  if (queryStr.includes('delete from team_leads')) {
    const targets = params.map(p => String(p || '').trim().toLowerCase());
    const initialLen = mockDb.team_leads.length;
    mockDb.team_leads = mockDb.team_leads.filter(tl => {
      const idStr = String(tl.id || '').trim().toLowerCase();
      const leadIdStr = String(tl.team_lead_id || '').trim().toLowerCase();
      const loginIdStr = String(tl.login_id || '').trim().toLowerCase();
      const emailStr = String(tl.email || '').trim().toLowerCase();
      return !targets.includes(idStr) && !targets.includes(leadIdStr) && !targets.includes(loginIdStr) && !targets.includes(emailStr);
    });
    return { rows: [], rowCount: initialLen - mockDb.team_leads.length };
  }

  // UPDATE employees SET team_name = NULL
  if (queryStr.includes('update employees set team_name = null') || queryStr.includes('update employees set team_id = null')) {
    const val = params[0];
    let updatedCount = 0;
    mockDb.employees.forEach(e => {
      if (e.team_name && String(e.team_name).toLowerCase() === String(val).toLowerCase()) {
        e.team_name = null;
        updatedCount++;
      }
    });
    return { rows: [], rowCount: updatedCount };
  }

  // SELECT FROM deleted_logs
  if (queryStr.includes('select') && queryStr.includes('from deleted_logs')) {
    const list = [...mockDb.deleted_logs].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return { rows: list, rowCount: list.length };
  }

  // INSERT INTO deleted_logs
  if (queryStr.includes('insert into deleted_logs')) {
    const newLog = {
      id: mockDb.deleted_logs.length + 1,
      item_type: params[0],
      deleted_id: params[1],
      name: params[2] || '',
      deleted_by: params[3] || 'HR Admin',
      reason: params[4] || 'Deleted from dashboard',
      created_at: new Date()
    };
    mockDb.deleted_logs.push(newLog);
    return { rows: [newLog], rowCount: 1 };
  }

  return { rows: [], rowCount: 0 };
}

module.exports = {
  initializeDatabase,
  query,
  getPool: () => pool,
  isMock: () => useMock,
  mockStore: mockDb
};
