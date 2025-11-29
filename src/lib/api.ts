// import { zValidator } from "@hono/zod-validator";
import { z } from 'zod';
import { Hono } from 'hono';
import { logger } from 'hono/logger';

export const HelloResponse = z.object({
  message: z.literal('Hello World!'),
});

export type HelloResponse = z.infer<typeof HelloResponse>;

const app = new Hono().use(logger()).get('/status', (c) => {
  return c.json<HelloResponse>({ message: 'Hello World!' });
});

const api = new Hono().route('/api', app);

export default api;
export type API = typeof app; // This is supposed to be 'api', but it appends '/api' to all routes twice?
