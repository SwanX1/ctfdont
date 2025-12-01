import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import Database from '$lib/database/Database';

export function requiresAuthentication(requiredRole?: string | string[]) {
  let requiredRoles: string[];

  if (typeof requiredRole === 'string') {
    requiredRoles = [requiredRole];
  } else if (Array.isArray(requiredRole)) {
    requiredRoles = requiredRole;
  } else {
    requiredRoles = [];
  }

  return createMiddleware<{
    Variables: {
      userId: number;
      userNonce: string;
    };
  }>(async (c, next) => {
    let token: string | null = null;

    const authHeader = c.req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    }

    const authCookie = getCookie(c, 'session_nonce');
    if (!token && authCookie) {
      token = authCookie;
    }

    if (!token) {
      return c.json({ message: 'Unauthenticated' }, 401);
    }

    // Validate the session token
    const userId = await Database.auth.validateSession(token);

    if (userId === null) {
      return c.json({ message: 'Unauthorized' }, 401);
    }

    const user = await Database.users.byId(userId);
    if (user === null) {
      return c.json({ message: 'Unauthorized' }, 401);
    }

    if (requiredRoles.length > 0 && !requiredRoles.includes(user.role)) {
      return c.json({ message: 'Forbidden' }, 403);
    }

    c.set('userId', userId);
    c.set('userNonce', token);

    await next();
  });
}
