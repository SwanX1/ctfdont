import type { SQL } from 'bun';

export class User {
  constructor(
    private db: SQL,
    public id: number,
    public username: string,
    public password_hash: string
  ) {}

  public setUsername(username: string): Promise<void> {
    return this.db`UPDATE users SET username = ${username} WHERE id = ${this.id};`;
  }

  public setPassword(password: string): Promise<void> {
    return this.db`UPDATE users SET password_hash = ${password} WHERE id = ${this.id};`;
  }

  public verifyPassword(password: string): Promise<boolean> {
    return Bun.password.verify(password, this.password_hash);
  }
}

export class UserManager {
  constructor(private db: SQL) {}

  public async init() {
    await this.db`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL
      );
    `;
  }

  // Password is hashed in this method
  public async createUser(username: string, password: string): Promise<User> {
    if (username.length === 0 || password.length === 0) {
      throw new Error('Username and password cannot be empty');
    }

    if (username.length > 255) {
      throw new Error('Username cannot exceed 255 characters');
    }

    const passwordHash = await Bun.password.hash(password, {
      // TODO: make configurable, maybe?
      algorithm: 'argon2id',
      timeCost: 8,
      memoryCost: 2 ** 16,
    });

    const result = await this.db<{ id: number }[]>`
      INSERT INTO users (username, password_hash) VALUES (${username}, ${passwordHash}) RETURNING id;
    `;

    const userId = result[0].id as number;

    return (await this.byId(userId))!;
  }

  public async byId(id: number): Promise<User | null> {
    const result = await this.db<{ id: number; username: string; password_hash: string }[]>`
      SELECT id, username, password_hash FROM users WHERE id = ${id};
    `;

    if (result.length === 0) {
      return null;
    }

    const row = result[0];
    return new User(this.db, row.id, row.username, row.password_hash);
  }

  public async byUsername(username: string): Promise<User | null> {
    const result = await this.db<{ id: number; username: string; password_hash: string }[]>`
      SELECT id, username, password_hash FROM users WHERE username = ${username};
    `;

    if (result.length === 0) {
      return null;
    }

    const row = result[0];
    return new User(this.db, row.id, row.username, row.password_hash);
  }

  public async all(): Promise<User[]> {
    const result = await this.db<{ id: number; username: string; password_hash: string }[]>`
      SELECT * FROM users;
    `;

    return result.map((row) => new User(this.db, row.id, row.username, row.password_hash));
  }
}
