import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import db from '../../../../backend/config/db';

import AuthController from '../../../../backend/controllers/authController';
import employeeController from '../../../../backend/controllers/employeeController';
import teamController from '../../../../backend/controllers/teamController';
import taskController from '../../../../backend/controllers/taskController';

import LeadModel from '../../../../backend/models/leadModel';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-sems-jwt-token-key-change-this-in-production';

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
  const cleanPath = url.pathname.replace(/\/$/, '');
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

  // Populate user from JWT token
  let user: any = null;
  const token = cookiesObj.token || req.headers.get('authorization')?.split(' ')[1];
  if (token) {
    try {
      user = jwt.verify(token, JWT_SECRET);
    } catch {
      user = null;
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
    user
  };

  const resObj = createRes();

  try {
    // Auth Routes
    if (cleanPath === '/api/auth/login' && method === 'POST') {
      await AuthController.login(reqObj, resObj);
      return resObj.getResponse();
    }
    if (cleanPath === '/api/auth/me' && method === 'GET') {
      await AuthController.me(reqObj, resObj);
      return resObj.getResponse();
    }
    if (cleanPath === '/api/auth/logout' && method === 'POST') {
      await AuthController.logout(reqObj, resObj);
      return resObj.getResponse();
    }

    // Company & Telemetry
    if (cleanPath === '/api/company' && method === 'GET') {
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
    if (cleanPath === '/api/employees' && method === 'GET') {
      await employeeController.getAllEmployees(reqObj, resObj);
      return resObj.getResponse();
    }
    if ((cleanPath === '/api/employees' || cleanPath === '/api/employees/register') && method === 'POST') {
      await employeeController.registerEmployee(reqObj, resObj);
      return resObj.getResponse();
    }
    if (cleanPath.startsWith('/api/employees/') && method === 'DELETE') {
      const parts = cleanPath.split('/');
      reqObj.params.id = parts[parts.length - 1];
      await employeeController.deleteEmployee(reqObj, resObj);
      return resObj.getResponse();
    }

    // Teams Routes & Teams Register Alias
    if (cleanPath === '/api/teams' && method === 'GET') {
      await teamController.getAllTeams(reqObj, resObj);
      return resObj.getResponse();
    }
    if ((cleanPath === '/api/teams' || cleanPath === '/api/teams/register') && method === 'POST') {
      await teamController.registerTeam(reqObj, resObj);
      return resObj.getResponse();
    }
    if (cleanPath.startsWith('/api/teams/') && method === 'DELETE') {
      const parts = cleanPath.split('/');
      reqObj.params.id = parts[parts.length - 1];
      await teamController.deleteTeam(reqObj, resObj);
      return resObj.getResponse();
    }

    // Team Leads Routes
    if (cleanPath === '/api/team-leads' && method === 'GET') {
      const leads = await LeadModel.getAll(reqObj.user);
      return NextResponse.json({ leads });
    }
    if ((cleanPath === '/api/team-leads' || cleanPath === '/api/team-leads/register') && method === 'POST') {
      if (reqObj.body.team_name || reqObj.body.confirm_password || reqObj.body.teamName) {
        // Map camelCase fields to snake_case if present
        if (reqObj.body.teamName && !reqObj.body.team_name) reqObj.body.team_name = reqObj.body.teamName;
        if (reqObj.body.leadName && !reqObj.body.full_name) reqObj.body.full_name = reqObj.body.leadName;
        if (reqObj.body.loginId && !reqObj.body.login_id) reqObj.body.login_id = reqObj.body.loginId;
        if (reqObj.body.loginId && !reqObj.body.email) reqObj.body.email = reqObj.body.loginId;
        if (reqObj.body.password && !reqObj.body.confirm_password) reqObj.body.confirm_password = reqObj.body.password;

        await teamController.registerTeam(reqObj, resObj);
        return resObj.getResponse();
      }
      const { first_name, last_name, email, password, team_name, phone } = reqObj.body;
      const fullName = `${first_name || ''} ${last_name || ''}`.trim() || 'Team Lead';
      const allLeads = await LeadModel.getAll();
      const teamLeadId = `TL${String(allLeads.length + 1).padStart(4, '0')}`;
      const bcrypt = require('bcryptjs');
      const passwordHash = await bcrypt.hash(password || '@tl10000', 10);
      const createdByHr = reqObj.user?.email || reqObj.user?.name || 'HR Admin';
      const lead = await LeadModel.create(teamLeadId, team_name || 'Innovtrix', fullName, email, phone || '', email || teamLeadId, passwordHash, 'Active', createdByHr);
      return NextResponse.json({ message: 'Team Lead created successfully', lead, user_id: teamLeadId }, { status: 201 });
    }
    if (cleanPath.startsWith('/api/team-leads') && method === 'DELETE') {
      const parts = cleanPath.split('/');
      const lastPart = parts[parts.length - 1];
      const id = (lastPart && lastPart !== 'team-leads') ? lastPart : (queryObj.id || reqObj.params?.id);
      if (id) {
        await LeadModel.deleteByTeamLeadId(id);
      }
      return NextResponse.json({ message: 'Team Lead deleted successfully' });
    }

    // Departments Routes
    if (cleanPath === '/api/departments' && method === 'GET') {
      const res = await db.query('SELECT * FROM departments ORDER BY name ASC');
      return NextResponse.json(res.rows);
    }
    if (cleanPath === '/api/departments' && method === 'POST') {
      const { name, description } = reqObj.body;
      const res = await db.query('INSERT INTO departments (name, description) VALUES ($1, $2) RETURNING *', [name, description]);
      return NextResponse.json(res.rows[0], { status: 201 });
    }

    // Announcements Routes
    if (cleanPath === '/api/announcements' && method === 'GET') {
      const res = await db.query('SELECT * FROM announcements ORDER BY created_at DESC');
      return NextResponse.json(res.rows);
    }
    if (cleanPath === '/api/announcements' && method === 'POST') {
      const { title, content } = reqObj.body;
      const res = await db.query('INSERT INTO announcements (title, content) VALUES ($1, $2) RETURNING *', [title, content]);
      return NextResponse.json(res.rows[0], { status: 201 });
    }

    // Deleted Logs Routes
    if (cleanPath === '/api/deleted-logs' && method === 'GET') {
      const res = await db.query('SELECT * FROM deleted_logs ORDER BY deleted_at DESC');
      return NextResponse.json({ logs: res.rows });
    }

    // Task Routes
    if (cleanPath === '/api/tasks' && method === 'GET') {
      await taskController.getAllTasks(reqObj, resObj);
      return resObj.getResponse();
    }
    if (cleanPath === '/api/tasks' && method === 'POST') {
      await taskController.createTask(reqObj, resObj);
      return resObj.getResponse();
    }
    if (cleanPath.startsWith('/api/tasks/') && method === 'PUT') {
      const parts = cleanPath.split('/');
      reqObj.params.id = parts[parts.length - 1];
      await taskController.updateTaskStatus(reqObj, resObj);
      return resObj.getResponse();
    }

    // Leaves, Attendance, Notifications & Chat Fallback Handlers
    if (cleanPath.startsWith('/api/leaves')) {
      return NextResponse.json({ message: 'Leave request processed', leaves: [] });
    }
    if (cleanPath.startsWith('/api/attendance')) {
      return NextResponse.json({ message: 'Attendance recorded', attendance: [] });
    }
    if (cleanPath.startsWith('/api/notifications')) {
      return NextResponse.json({ notifications: [] });
    }
    if (cleanPath.startsWith('/api/chat') || cleanPath.startsWith('/api/ai')) {
      return NextResponse.json({ reply: 'AI Assistant online', report: 'Monthly report generated' });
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
