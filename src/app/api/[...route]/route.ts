import { NextRequest, NextResponse } from 'next/server';
import db from '../../../../backend/config/db';

import AuthController from '../../../../backend/controllers/authController';
import employeeController from '../../../../backend/controllers/employeeController';
import teamController from '../../../../backend/controllers/teamController';
import taskController from '../../../../backend/controllers/taskController';

import LeadModel from '../../../../backend/models/leadModel';

function createRes() {
  let status = 200;
  const headers = new Headers({ 'Content-Type': 'application/json' });
  let responseObj: NextResponse | null = null;

  const res: any = {
    status(code: number) {
      status = code;
      return this;
    },
    setHeader(name: string, value: string) {
      headers.set(name, value);
      return this;
    },
    cookie(name: string, value: string, options: any = {}) {
      const parts = [`${name}=${value}`];
      if (options.maxAge) parts.push(`Max-Age=${Math.floor(options.maxAge / 1000)}`);
      if (options.httpOnly) parts.push('HttpOnly');
      if (options.path) parts.push(`Path=${options.path || '/'}`);
      if (options.sameSite) parts.push(`SameSite=${options.sameSite}`);
      headers.append('Set-Cookie', parts.join('; '));
      return this;
    },
    clearCookie(name: string, options: any = {}) {
      headers.append('Set-Cookie', `${name}=; Max-Age=0; Path=${options.path || '/'}`);
      return this;
    },
    json(data: any) {
      responseObj = new NextResponse(JSON.stringify(data), { status, headers });
      return responseObj;
    },
    send(data: any) {
      const content = typeof data === 'object' ? JSON.stringify(data) : String(data);
      responseObj = new NextResponse(content, { status, headers });
      return responseObj;
    },
    getResponse() {
      return responseObj || new NextResponse(JSON.stringify({ error: 'No response' }), { status: 500, headers });
    }
  };

  return res;
}

async function handleApiRequest(req: NextRequest) {
  await db.initializeDatabase();
  const url = new URL(req.url);
  const path = url.pathname;
  const method = req.method;

  // Extract cookies
  const cookiesObj: Record<string, string> = {};
  req.cookies.getAll().forEach(c => {
    cookiesObj[c.name] = c.value;
  });

  // Extract query params
  const queryObj: Record<string, string> = {};
  url.searchParams.forEach((v, k) => {
    queryObj[k] = v;
  });

  // Parse JSON body if applicable
  let bodyObj: any = {};
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    try {
      bodyObj = await req.json();
    } catch {
      bodyObj = {};
    }
  }

  const reqObj: any = {
    method,
    url: url.pathname + url.search,
    headers: Object.fromEntries(req.headers.entries()),
    cookies: cookiesObj,
    query: queryObj,
    body: bodyObj,
    params: {},
  };

  const resObj = createRes();

  try {
    // Auth Routes
    if (path.endsWith('/api/auth/login') && method === 'POST') {
      await AuthController.login(reqObj, resObj);
      return resObj.getResponse();
    }
    if (path.endsWith('/api/auth/me') && method === 'GET') {
      await AuthController.me(reqObj, resObj);
      return resObj.getResponse();
    }
    if (path.endsWith('/api/auth/logout') && method === 'POST') {
      await AuthController.logout(reqObj, resObj);
      return resObj.getResponse();
    }

    // Company & Telemetry
    if (path.endsWith('/api/company') && method === 'GET') {
      const empRes = await db.query('SELECT COUNT(*) AS count FROM employees');
      const deptRes = await db.query('SELECT COUNT(*) AS count FROM departments');
      const teamRes = await db.query('SELECT COUNT(*) AS count FROM teams');
      const deptsRes = await db.query('SELECT id, name, description FROM departments ORDER BY name ASC');
      const teamsRes = await db.query('SELECT t.team_id AS id, t.team_name AS name, t.department AS department_name FROM teams t ORDER BY t.team_name ASC');
      const announceRes = await db.query('SELECT * FROM announcements ORDER BY created_at DESC LIMIT 3');

      return NextResponse.json({
        company: {
          name: 'Innovtrix',
          logo: '',
          about: 'Innovtrix is a next-generation engineering powerhouse creating state-of-the-art WebGPU, cloud-native backend infrastructures, and corporate enterprise telemetry solutions.',
          mission: 'To empower organizations with robust software architecture, secure role-based controls, and seamless data telemetry.',
          vision: 'Leading the future of digital-first enterprise management systems with security, stability, and speed.',
          statistics: {
            employee_count: parseInt(empRes.rows[0]?.count || 0, 10),
            department_count: parseInt(deptRes.rows[0]?.count || 0, 10),
            team_count: parseInt(teamRes.rows[0]?.count || 0, 10),
            project_count: 12,
            performance_overview: 92
          }
        },
        departments: deptsRes.rows,
        teams: teamsRes.rows,
        announcements: announceRes.rows,
        careers: [
          { id: 1, title: 'Senior Frontend Developer (React/WebGPU)', department: 'Engineering', location: 'Remote / Hybrid' },
          { id: 2, title: 'Backend Software Architect (Node.js/Postgres)', department: 'Engineering', location: 'Remote' },
          { id: 3, title: 'Technical Recruiter', department: 'Human Resources', location: 'New York Office' }
        ],
        contact: {
          email: 'prasanthsenthilkumar09@gmail.com',
          phone: '7200608333',
          address: 'salem,tamilnadu'
        }
      });
    }

    // Employee Routes
    if (path.endsWith('/api/employees') && method === 'GET') {
      await employeeController.getAllEmployees(reqObj, resObj);
      return resObj.getResponse();
    }
    if (path.endsWith('/api/employees') && method === 'POST') {
      await employeeController.registerEmployee(reqObj, resObj);
      return resObj.getResponse();
    }
    if (path.includes('/api/employees/') && method === 'DELETE') {
      const parts = path.split('/');
      reqObj.params.id = parts[parts.length - 1];
      await employeeController.deleteEmployee(reqObj, resObj);
      return resObj.getResponse();
    }

    // Teams Routes
    if (path.endsWith('/api/teams') && method === 'GET') {
      await teamController.getAllTeams(reqObj, resObj);
      return resObj.getResponse();
    }
    if (path.endsWith('/api/teams') && method === 'POST') {
      await teamController.registerTeam(reqObj, resObj);
      return resObj.getResponse();
    }
    if (path.includes('/api/teams/') && method === 'DELETE') {
      const parts = path.split('/');
      reqObj.params.id = parts[parts.length - 1];
      await teamController.deleteTeam(reqObj, resObj);
      return resObj.getResponse();
    }

    // Team Leads Routes
    if (path.endsWith('/api/team-leads') && method === 'GET') {
      const leads = await LeadModel.getAll();
      return NextResponse.json(leads);
    }
    if (path.endsWith('/api/team-leads') && method === 'POST') {
      const { teamLeadId, teamName, fullName, email, phone, loginId, password, createdByHr } = reqObj.body;
      const created = await LeadModel.create(teamLeadId, teamName, fullName, email, phone, loginId, password, 'Active', createdByHr);
      return NextResponse.json({ message: 'Team Lead created successfully', lead: created }, { status: 201 });
    }
    if (path.includes('/api/team-leads/') && method === 'DELETE') {
      const parts = path.split('/');
      const id = parts[parts.length - 1];
      await LeadModel.deleteByTeamLeadId(id);
      return NextResponse.json({ message: 'Team Lead deleted successfully' });
    }

    // Departments Routes
    if (path.endsWith('/api/departments') && method === 'GET') {
      const res = await db.query('SELECT * FROM departments ORDER BY name ASC');
      return NextResponse.json(res.rows);
    }
    if (path.endsWith('/api/departments') && method === 'POST') {
      const { name, description } = reqObj.body;
      const res = await db.query('INSERT INTO departments (name, description) VALUES ($1, $2) RETURNING *', [name, description]);
      return NextResponse.json(res.rows[0], { status: 201 });
    }

    // Announcements Routes
    if (path.endsWith('/api/announcements') && method === 'GET') {
      const res = await db.query('SELECT * FROM announcements ORDER BY created_at DESC');
      return NextResponse.json(res.rows);
    }
    if (path.endsWith('/api/announcements') && method === 'POST') {
      const { title, content } = reqObj.body;
      const res = await db.query('INSERT INTO announcements (title, content) VALUES ($1, $2) RETURNING *', [title, content]);
      return NextResponse.json(res.rows[0], { status: 201 });
    }

    // Deleted Logs Routes
    if (path.endsWith('/api/deleted-logs') && method === 'GET') {
      const res = await db.query('SELECT * FROM deleted_logs ORDER BY deleted_at DESC');
      return NextResponse.json({ logs: res.rows });
    }

    // Task Routes
    if (path.endsWith('/api/tasks') && method === 'GET') {
      await taskController.getAllTasks(reqObj, resObj);
      return resObj.getResponse();
    }
    if (path.endsWith('/api/tasks') && method === 'POST') {
      await taskController.createTask(reqObj, resObj);
      return resObj.getResponse();
    }
    if (path.includes('/api/tasks/') && method === 'PUT') {
      const parts = path.split('/');
      reqObj.params.id = parts[parts.length - 1];
      await taskController.updateTaskStatus(reqObj, resObj);
      return resObj.getResponse();
    }

    // Default fallback
    return NextResponse.json({ error: 'Endpoint not found' }, { status: 404 });
  } catch (error: any) {
    console.error('Serverless API Error:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return handleApiRequest(req);
}

export async function POST(req: NextRequest) {
  return handleApiRequest(req);
}

export async function PUT(req: NextRequest) {
  return handleApiRequest(req);
}

export async function DELETE(req: NextRequest) {
  return handleApiRequest(req);
}
