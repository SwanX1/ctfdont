import { createMiddleware } from 'hono/factory';
import { getCookie } from 'hono/cookie';
import Database from '$lib/database/Database';

export function requiresAuthentication() {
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
      return c.json({ message: 'Unauthorized' }, 401);
    }

    // Validate the session token
    const userId = await Database.auth.validateSession(token);

    if (userId === null) {
      return c.json({ message: 'Unauthorized' }, 401);
    }

    c.set('userId', userId);
    c.set('userNonce', token);

    await next();
  });
}
