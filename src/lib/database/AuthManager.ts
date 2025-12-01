import type { SQL } from 'bun';

// TODO: replace with redis or another kv store for production use
// could be faster and scalable across multiple instances of the app
export class AuthManager {
  constructor(private db: SQL) {}

  public async init() {
    await this.db`
      CREATE TABLE IF NOT EXISTS sessions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        nonce TEXT NOT NULL UNIQUE,
        expires TIMESTAMP NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
      )
    `;
  }

  public async createSession(userId: number, expires: Date): Promise<string> {
    const nonce = crypto.randomUUID();
    await this.db`
      INSERT INTO sessions (nonce, user_id, expires) VALUES (${nonce}, ${userId}, ${expires.toISOString()});
    `;
    return nonce;
  }

  public async validateSession(nonce: string): Promise<number | null> {
    // We just need to check if a session exists.
    const session = await this.db<{ user_id: number }[]>`
      SELECT user_id FROM sessions WHERE nonce = ${nonce} AND expires > NOW();
    `;
    if (session.length === 0) {
      return null;
    }
    return session[0].user_id;
  }

  public async cleanupExpiredSessions(): Promise<void> {
    await this.db`
      DELETE FROM sessions WHERE expires <= NOW();
    `;
  }

  public async revokeSession(nonce: string): Promise<void> {
    await this.db`
      DELETE FROM sessions WHERE nonce = ${nonce};
    `;
  }
}
