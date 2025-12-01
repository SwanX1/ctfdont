import { z } from 'zod';
import { Hono } from 'hono';
import db from '../database/Database';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import { setCookie } from 'hono/cookie';
import { requiresAuthentication } from '../middleware/auth';

export const LoginCredentials = z.object({
  username: z.string().min(1).max(255),
  password: z.string().min(1),
});

const app = new Hono()
  // Registration endpoint
  .post('/login', zValidator('json', LoginCredentials), async (c) => {
    const { username, password } = c.req.valid('json');

    const user = await db.users.byUsername(username);
    if (user === null) {
      throw new HTTPException(401, { message: 'Invalid username or password' });
    }

    const passwordValid = await user.verifyPassword(password);
    if (!passwordValid) {
      throw new HTTPException(401, { message: 'Invalid username or password' });
    }

    const expires = new Date();
    expires.setDate(expires.getDate() + 7); // Session valid for 7 days

    const nonce = await db.auth.createSession(user.id, expires);

    setCookie(c, 'session_nonce', nonce, {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      expires,
    });

    return c.json({ nonce, expires: expires.toISOString() });
  })
  .post('/logout', requiresAuthentication(), async (c) => {
    const nonce = c.get('userNonce');
    if (!nonce) {
      throw new Error('Unreachable: authenticated request missing nonce');
    }

    await db.auth.revokeSession(nonce);

    // Clear the cookie
    setCookie(c, 'session_nonce', '', {
      httpOnly: true,
      secure: true,
      sameSite: 'Lax',
      expires: new Date(0),
    });

    return c.json({ message: 'Logged out successfully' });
  });

export default app;
