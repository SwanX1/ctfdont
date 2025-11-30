import { z } from 'zod';
import { Hono } from 'hono';
import { logger } from 'hono/logger';
import db from '../database/Database';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';

export const UserCredentials = z.object({
  username: z.string().min(1).max(255),
  password: z.string().min(1),
});

export type UserCredentials = z.infer<typeof UserCredentials>;

const app = new Hono()
  .use(logger())
  // Registration endpoint
  .post('/', zValidator('json', UserCredentials), async (c) => {
    const { username, password } = c.req.valid('json');

    if ((await db.users.byUsername(username)) !== null) {
      throw new HTTPException(409, { message: 'Username already exists' });
    }

    const user = await db.users.createUser(username, password);

    return c.json<{ id: number; username: string }>({ id: user.id, username: user.username }, 201);
  })
  .get('/all', async (c) => {
    const users = await db.users.all();
    return c.json<
      {
        id: number;
        username: string;
      }[]
    >(users.map((user) => ({ id: user.id, username: user.username })));
  })
  .get(
    '/:id',
    zValidator(
      'param',
      z.object({
        id: z.string().transform((str) => parseInt(str, 10)),
      })
    ),
    async (c) => {
      const { id } = c.req.valid('param');

      const user = await db.users.byId(id);
      if (user === null) {
        throw new HTTPException(404, { message: 'User not found' });
      }

      return c.json<{ id: number; username: string }>({ id: user.id, username: user.username });
    }
  );

export default app;
