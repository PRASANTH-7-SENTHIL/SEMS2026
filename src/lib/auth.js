import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-sems-jwt-token-key-change-this-in-production';

export function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

/**
 * @param {string} token
 * @returns {any}
 */
export function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (error) {
    return null;
  }
}

/**
 * @param {Request} request
 * @returns {any}
 */
export function getUserFromRequest(request) {
  try {
    // 1. Check Authorization header
    const authHeader = request.headers.get('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      return verifyToken(token);
    }

    // 2. Check cookies
    const cookieHeader = request.headers.get('cookie');
    if (cookieHeader) {
      const cookies = Object.fromEntries(
        cookieHeader.split(';').map(c => c.trim().split('='))
      );
      if (cookies.token) {
        return verifyToken(decodeURIComponent(cookies.token));
      }
    }
  } catch (err) {
    console.error('Error extracting user from request:', err);
  }
  return null;
}

export function hasRole(user, allowedRoles) {
  if (!user || !user.role) return false;
  const normalizedUserRole = user.role === 'TEAM_LEAD' ? 'LEAD' : user.role;
  return allowedRoles.some(role => {
    const r = role === 'TEAM_LEAD' ? 'LEAD' : role;
    return r === normalizedUserRole;
  });
}
