import { Hono } from 'hono';
import { logger } from 'hono/logger';
import Database from './database/Database';
import { SQL } from 'bun';
import { HTTPException } from 'hono/http-exception';
import { trimTrailingSlash } from 'hono/trailing-slash';

// Initialize the database.
try {
  await Database.init();
} catch (e) {
  console.error('Failed to initialize the database:', e);
  process.exit(1);
}

const app = new Hono()
  .use(logger())
  .use(trimTrailingSlash())
  .route('/user', (await import('./api/user')).default)
  .route('/auth', (await import('./api/auth')).default)
  .route('/challenges', (await import('./api/challenges')).default);

app.onError((error, c) => {
  if (error instanceof HTTPException) {
    return c.json({ message: error.message }, error.status);
  }

  if (error instanceof SQL.PostgresError) {
    console.error(
      `PostgreSQL Error ${error.code}${error.errno ? ` [${error.errno}]` : ''}: ${error.message}\nSee below for details.`
    );

    if (error.detail) {
      console.error(`Detail: ${error.detail}`);
    }
    if (error.hint) {
      console.error(`Hint: ${error.hint}`);
    }
  } else if (error instanceof SQL.SQLiteError) {
    console.error(
      `SQLite Error ${error.code} [${error.errno}]: ${error.message}\nSee below for details.`
    );
  } else if (error instanceof SQL.SQLError) {
    console.error(`SQL Error ${error.name}: ${error.message}\nSee below for details.`);
  }

  console.error({
    ...error,
  });

  return c.json({ message: 'Internal Server Error' }, 500);
});

export default new Hono().route('/api', app);
export type API = typeof app;
