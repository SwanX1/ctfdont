import { z } from 'zod';
import { Hono } from 'hono';
import Database from '../database/Database';
import { zValidator } from '@hono/zod-validator';
import { HTTPException } from 'hono/http-exception';
import { requiresAuthentication } from '../middleware/auth';

export const ChallengeSchema = z.object({
  name: z.string().min(1).max(1000),
  description: z.string().min(1).max(2000),
  visible: z.boolean().optional().default(false),

  extras: z.record(z.string().min(1).max(1000), z.string().min(1).max(2000)).optional().default({}),

  flags: z
    .array(
      z.object({
        flag: z.string().min(1).max(2000),
        type: z.string().min(1).max(100).optional().default('static'),
      })
    )
    .optional()
    .default([]),
});

const app = new Hono()
  // Registration endpoint
  .post(
    '/',
    requiresAuthentication('admin'),
    zValidator('json', ChallengeSchema.pick({ name: true, description: true })),
    async (c) => {
      const { name, description } = c.req.valid('json');

      const challengeId = await Database.challenges.createChallenge(name, description);
      const challenge = await Database.challenges.getChallengeById(challengeId);

      if (challenge === null) {
        throw new Error('Unreachable: failed to retrieve newly created challenge');
      }

      return c.json(challenge, 201);
    }
  )
  .patch(
    '/:id',
    requiresAuthentication('admin'),
    zValidator(
      'json',
      ChallengeSchema.partial()
        .omit({ extras: true })
        .and(
          z.object({
            // Nullable extras to allow deletion
            extras: z
              .record(z.string().min(1).max(1000), z.string().min(1).max(2000).nullable())
              .optional(),
          })
        )
    ),
    async (c) => {
      const id = Number(c.req.param('id'));

      const challenge = await Database.challenges.getChallengeById(id);
      if (challenge === null) {
        throw new HTTPException(404, { message: 'Challenge not found' });
      }

      const { name, description, visible, extras, flags } = c.req.valid('json');

      if (name !== undefined || description !== undefined || visible !== undefined) {
        await Database.challenges.setChallengeData(id, {
          name,
          description,
          visible,
        });
      }

      if (extras !== undefined) {
        for (const [key, value] of Object.entries(extras)) {
          await Database.challenges.setChallengeExtra(id, key, value);
        }
      }

      if (flags !== undefined) {
        await Database.challenges.removeFlags(id);

        for (const flag of flags) {
          await Database.challenges.addFlagToChallenge(id, flag.flag, flag.type);
        }
      }

      const updatedChallenge = await Database.challenges.getChallengeById(id);

      return c.json(updatedChallenge);
    }
  )
  .delete('/:id', requiresAuthentication('admin'), async (c) => {
    const id = Number(c.req.param('id'));

    const challenge = await Database.challenges.getChallengeById(id);
    if (challenge === null) {
      throw new HTTPException(404, { message: 'Challenge not found' });
    }

    await Database.challenges.deleteChallenge(id);

    return c.status(204);
  })
  .get('/all', async (c) => {
    const challenges = await Database.challenges.getAllChallenges();
    return c.json(challenges);
  })
  .get('/:id', async (c) => {
    const id = Number(c.req.param('id'));

    const challenge = await Database.challenges.getChallengeById(id);
    if (challenge === null) {
      throw new HTTPException(404, { message: 'Challenge not found' });
    }

    return c.json(challenge);
  });

export default app;
