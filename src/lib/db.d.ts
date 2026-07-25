import { Pool } from 'pg';

declare const pool: Pool;
export default pool;

export function query(text: string, params?: any[]): Promise<any>;
