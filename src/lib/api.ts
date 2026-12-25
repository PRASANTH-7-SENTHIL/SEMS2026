export type UserRole = 'HR' | 'TEAM_LEAD' | 'EMPLOYEE';

export interface AuthUser {
  role: UserRole;
  id: string;
  hr_id: string;
  full_name: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE';
  team_id?: number;
  team_name?: string;
  department_name?: string;
  team_lead_id?: string;
  team_lead_name?: string;
  employee_id?: string;
  first_name?: string;
  last_name?: string;
  phone?: string | null;
  designation?: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json().catch(() => ({}))
    : {};

  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed with status ${res.status}`,
      res.status
    );
  }

  return data as T;
}

export function dashboardPathForRole(role: UserRole): string {
  if (role === 'HR') return '/hr_dashboard';
  if (role === 'TEAM_LEAD') return '/team_lead_dashboard';
  return '/employee_dashboard';
}

export function fileToDataUri(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
}
