const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-sems-jwt-token-key-change-this-in-production';

const authMiddleware = (allowedRoles = []) => {
  return (req, res, next) => {
    try {
      // Get token from cookie or header
      const token = req.cookies?.token || req.headers.authorization?.split(' ')[1];

      if (!token) {
        return res.status(401).json({ error: 'Unauthenticated. Access denied.' });
      }

      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;

      if (allowedRoles.length > 0 && !allowedRoles.includes(decoded.role)) {
        return res.status(403).json({ error: 'Unauthorized role access.' });
      }

      next();
    } catch (error) {
      console.error('Authentication middleware error:', error.message);
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }
  };
};

module.exports = authMiddleware;
