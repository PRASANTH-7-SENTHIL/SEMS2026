import { NextRequest, NextResponse } from 'next/server';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import db from '../../../../backend/config/db';

import authRoutes from '../../../../backend/routes/authRoutes';
import departmentRoutes from '../../../../backend/routes/departmentRoutes';
import teamRoutes from '../../../../backend/routes/teamRoutes';
import leadRoutes from '../../../../backend/routes/leadRoutes';
import employeeRoutes from '../../../../backend/routes/employeeRoutes';
import taskRoutes from '../../../../backend/routes/taskRoutes';
import attendanceRoutes from '../../../../backend/routes/attendanceRoutes';
import leaveRoutes from '../../../../backend/routes/leaveRoutes';
import notificationRoutes from '../../../../backend/routes/notificationRoutes';
import companyRoutes from '../../../../backend/routes/companyRoutes';
import announcementRoutes from '../../../../backend/routes/announcementRoutes';
import deletedLogRoutes from '../../../../backend/routes/deletedLogRoutes';

// Create Express app instance for Next.js API catch-all
const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/team-leads', leadRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leaves', leaveRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/deleted-logs', deletedLogRoutes);

// Adapter function to handle NextRequest with Express app
async function handleRequest(req: NextRequest) {
  await db.initializeDatabase();

  return new Promise<NextResponse>((resolve) => {
    const url = new URL(req.url);
    
    // Create mock req and res objects for Express middleware
    const reqObj: any = {
      method: req.method,
      url: url.pathname + url.search,
      headers: Object.fromEntries(req.headers.entries()),
      cookies: Object.fromEntries(
        req.cookies.getAll().map(c => [c.name, c.value])
      ),
      query: Object.fromEntries(url.searchParams.entries()),
      body: null,
    };

    const responseHeaders = new Headers();
    let responseStatus = 200;

    const resObj: any = {
      status(code: number) {
        responseStatus = code;
        return this;
      },
      setHeader(name: string, value: string) {
        responseHeaders.set(name, value);
        return this;
      },
      cookie(name: string, value: string, options: any) {
        const parts = [`${name}=${value}`];
        if (options?.maxAge) parts.push(`Max-Age=${Math.floor(options.maxAge / 1000)}`);
        if (options?.httpOnly) parts.push('HttpOnly');
        if (options?.path) parts.push(`Path=${options.path}`);
        if (options?.sameSite) parts.push(`SameSite=${options.sameSite}`);
        responseHeaders.append('Set-Cookie', parts.join('; '));
        return this;
      },
      json(data: any) {
        responseHeaders.set('Content-Type', 'application/json');
        resolve(
          new NextResponse(JSON.stringify(data), {
            status: responseStatus,
            headers: responseHeaders,
          })
        );
      },
      send(data: any) {
        resolve(
          new NextResponse(typeof data === 'object' ? JSON.stringify(data) : String(data), {
            status: responseStatus,
            headers: responseHeaders,
          })
        );
      },
      end(data?: any) {
        resolve(
          new NextResponse(data || '', {
            status: responseStatus,
            headers: responseHeaders,
          })
        );
      }
    };

    // Parse body for write operations
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      req.json().then((parsedBody) => {
        reqObj.body = parsedBody;
        app(reqObj, resObj);
      }).catch(() => {
        reqObj.body = {};
        app(reqObj, resObj);
      });
    } else {
      app(reqObj, resObj);
    }
  });
}

export async function GET(req: NextRequest) {
  return handleRequest(req);
}

export async function POST(req: NextRequest) {
  return handleRequest(req);
}

export async function PUT(req: NextRequest) {
  return handleRequest(req);
}

export async function DELETE(req: NextRequest) {
  return handleRequest(req);
}
