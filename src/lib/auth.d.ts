export function signToken(payload: any): string;
export function verifyToken(token: string): any;
export function getUserFromRequest(request: Request): any;
export function hasRole(user: any, allowedRoles: string[]): boolean;
