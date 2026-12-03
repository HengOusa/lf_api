import { ApiError } from '../utils/response.js';
import { isRevoked, verifyToken } from '../services/tokens.js';
import * as users from '../services/users.js';

export function bearerToken(req) {
  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export async function authenticate(req, res, next) {
  const token = bearerToken(req);
  if (!token) throw new ApiError(401, 'Unauthenticated.');

  const claims = verifyToken(token);
  if (await isRevoked(claims.jti)) throw new ApiError(401, 'Token has been revoked.');

  const user = await users.findById(claims.sub);
  if (!user) throw new ApiError(401, 'Unauthenticated.');

  req.auth = { claims, user };
  next();
}
