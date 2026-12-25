import { NextRequest, NextResponse } from 'next/server';
import http from 'http';
import { createRequire } from 'module';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const require = createRequire(import.meta.url);
const { app } = require('../../../../backend/app.js');

let serverPromise: Promise<number> | null = null;

function getInternalPort(): Promise<number> {
  if (!serverPromise) {
    serverPromise = new Promise<number>((resolve, reject) => {
      const server = http.createServer(app);
      server.on('error', reject);
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          resolve(addr.port);
        } else {
          reject(new Error('Failed to bind internal Express bridge port.'));
        }
      });
    });
  }
  return serverPromise;
}

async function proxyToExpress(req: NextRequest): Promise<NextResponse> {
  try {
    const port = await getInternalPort();
    const incomingUrl = new URL(req.url);
    const targetUrl = `http://127.0.0.1:${port}${incomingUrl.pathname}${incomingUrl.search}`;

    const forwardHeaders = new Headers();
    req.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower !== 'host' && lower !== 'connection' && lower !== 'content-length') {
        forwardHeaders.set(key, value);
      }
    });

    const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
    const body = hasBody ? await req.arrayBuffer() : undefined;

    const upstreamRes = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body: hasBody ? body : undefined,
      redirect: 'manual',
    });

    const resHeaders = new Headers();
    upstreamRes.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (lower !== 'transfer-encoding' && lower !== 'content-encoding' && lower !== 'set-cookie') {
        resHeaders.set(key, value);
      }
    });

    // Preserve multiple Set-Cookie headers cleanly
    const setCookies =
      typeof (upstreamRes.headers as any).getSetCookie === 'function'
        ? (upstreamRes.headers as any).getSetCookie()
        : [];
    for (const c of setCookies) {
      resHeaders.append('Set-Cookie', c);
    }

    const resBody = await upstreamRes.arrayBuffer();
    return new NextResponse(resBody, {
      status: upstreamRes.status,
      headers: resHeaders,
    });
  } catch (err: any) {
    console.error('[Vercel API Bridge Error]', err);
    return NextResponse.json(
      { error: err?.message || 'Internal API bridge error' },
      { status: 500 }
    );
  }
}

export const GET = proxyToExpress;
export const POST = proxyToExpress;
export const PUT = proxyToExpress;
export const PATCH = proxyToExpress;
export const DELETE = proxyToExpress;
export const OPTIONS = proxyToExpress;
