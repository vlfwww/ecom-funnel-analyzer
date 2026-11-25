import jwt from 'jsonwebtoken';

export function signToken(user) {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 bytes');
  }
  return jwt.sign(
    { sub: String(user.id), role: user.role, login: user.login },
    secret,
    { algorithm: 'HS256', expiresIn: '1h' },
  );
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'unauthorized' });
  try {
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
    });
    req.user = {
      id: Number(payload.sub),
      role: payload.role,
      login: payload.login,
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'unauthorized' });
  }
}

/** @param {...('client'|'analyst'|'admin')} roles */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'unauthorized' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    return next();
  };
}

export const requireCabinet = requireRole('analyst', 'admin');
export const requireAdmin = requireRole('admin');
