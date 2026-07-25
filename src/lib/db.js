import { Pool } from 'pg';
import { initializeDatabase } from './db-init.js';

let pool;
let useMock = false;

if (!global._postgresPool) {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not defined in environment variables.');
  }
  
  try {
    global._postgresPool = new Pool({
      connectionString,
      connectionTimeoutMillis: 2000, // Short timeout for rapid mock fallback
      idleTimeoutMillis: 10000,
    });
    
    // Auto-initialize tables and seed data in the background
    initializeDatabase(global._postgresPool).catch(err => {
      console.warn('Database auto-initialize failed, switching to live in-memory mock fallback...');
      useMock = true;
    });
  } catch (err) {
    console.warn('Postgres connection failed on startup, switching to live in-memory mock fallback...');
    useMock = true;
  }
}

pool = global._postgresPool;

export default pool;

export async function query(text, params) {
  if (useMock) {
    const { executeMockQuery } = await import('./mock-db.js');
    return executeMockQuery(text, params);
  }

  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV === 'development') {
      console.log('Executed query', { text, duration, rows: res.rowCount });
    }
    return res;
  } catch (error) {
    // Catch database connection failures and fall back to mock
    if (
      error.code === 'ECONNREFUSED' || 
      error.message?.includes('terminated') || 
      error.message?.includes('connect') ||
      error.message?.includes('refused')
    ) {
      console.warn('Postgres database offline. Bypassing query to live in-memory mock store...');
      useMock = true;
      const { executeMockQuery } = await import('./mock-db.js');
      return executeMockQuery(text, params);
    }
    console.error('Database query error:', error, { text });
    throw error;
  }
}
