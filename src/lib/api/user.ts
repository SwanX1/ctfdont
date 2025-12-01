import { z } from 'zod';
import { Hono } from 'hono';
import db from '../database/Database';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import { requiresAuthentication } from '$lib/middleware/auth';

export const UserCredentials = z.object({
  username: z.string().min(1).max(255),
  password: z.string().min(1),
});

export type UserCredentials = z.infer<typeof UserCredentials>;

export const PartialUser = z
  .object({
    username: z.string().min(1).max(255),
    password: z.string().min(1),
    role: z.string().min(1).max(50),
    team_id: z.number().nullable(),
  })
  .partial();

const app = new Hono()
  // Registration endpoint
  .post('/', zValidator('json', UserCredentials), async (c) => {
    const { username, password } = c.req.valid('json');

    if ((await db.users.byUsername(username)) !== null) {
      throw new HTTPException(409, { message: 'Username already exists' });
    }

    const user = await db.users.createUser(username, password);

    return c.json({ id: user.id, username: user.username }, 201);
  })
  .get('/me', requiresAuthentication(), async (c) => {
    const userId = c.get('userId');

    const user = await db.users.byId(userId);
    if (user === null) {
      throw new Error('Unreachable: authenticated user not found');
    }

    return c.json({ id: user.id, username: user.username, role: user.role, team_id: user.team_id });
  })
  .patch(
    '/me',
    requiresAuthentication(),
    zValidator('json', PartialUser.omit({ role: true })),
    async (c) => {
      const userId = c.get('userId');
      const updates = c.req.valid('json');

      const user = await db.users.byId(userId);
      if (user === null) {
        throw new Error('Unreachable: authenticated user not found');
      }

      if (updates.username) {
        await user.setUsername(updates.username);
      }

      if (updates.password) {
        await user.setPassword(updates.password);
      }

      // team_id can be null
      if (typeof updates.team_id !== 'undefined') {
        await user.setTeam(updates.team_id);
      }

      const updatedUser = await db.users.byId(userId);
      if (updatedUser === null) {
        throw new Error('Unreachable: authenticated user not found after update');
      }

      return c.json({
        id: updatedUser.id,
        username: updatedUser.username,
        role: updatedUser.role,
        team_id: updatedUser.team_id,
      });
    }
  )
  .get('/all', async (c) => {
    const users = await db.users.all();
    return c.json(
      users.map((user) => ({
        id: user.id,
        username: user.username,
        role: user.role,
        team_id: user.team_id,
      }))
    );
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

      return c.json({ id: user.id, username: user.username });
    }
  )
  .patch(
    '/:id',
    requiresAuthentication('admin'),
    zValidator(
      'param',
      z.object({
        id: z.string().transform((str) => parseInt(str, 10)),
      })
    ),
    zValidator('json', PartialUser),
    async (c) => {
      const { id } = c.req.valid('param');
      const updates = c.req.valid('json');

      const user = await db.users.byId(id);
      if (user === null) {
        throw new HTTPException(404, { message: 'User not found' });
      }

      if (updates.username) {
        await user.setUsername(updates.username);
      }

      if (updates.password) {
        await user.setPassword(updates.password);
      }

      if (updates.role) {
        await user.setRole(updates.role);
      }

      // team_id can be null
      if (typeof updates.team_id !== 'undefined') {
        await user.setTeam(updates.team_id);
      }

      const updatedUser = await db.users.byId(id);
      if (updatedUser === null) {
        throw new Error('Unreachable: user not found after update');
      }

      return c.json({
        id: updatedUser.id,
        username: updatedUser.username,
        role: updatedUser.role,
        team_id: updatedUser.team_id,
      });
    }
  )
  .delete(
    '/:id',
    requiresAuthentication('admin'),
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

      await user.delete();

      return c.newResponse(null, 204); // No content
    }
  );

export default app;
