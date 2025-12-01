import type { SQL } from 'bun';

export class User {
  constructor(
    private db: SQL,
    public id: number,
    public username: string,
    public password_hash: string,
    public role: string,
    public team_id: number | null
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

  public setRole(role: string): Promise<void> {
    return this.db`UPDATE users SET role = ${role} WHERE id = ${this.id};`;
  }

  public setTeam(teamId: number | null): Promise<void> {
    if (teamId === null) {
      return this.db`UPDATE users SET team_id = NULL WHERE id = ${this.id};`;
    } else {
      return this.db`UPDATE users SET team_id = ${teamId} WHERE id = ${this.id};`;
    }
  }

  public delete(): Promise<void> {
    return this.db`DELETE FROM users WHERE id = ${this.id};`;
  }
}

export class UserManager {
  constructor(private db: SQL) {}

  public async init() {
    await this.db`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'user',
        team_id INTEGER,
        FOREIGN KEY (team_id) REFERENCES teams (id) ON DELETE SET NULL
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
    const result = await this.db<
      {
        id: number;
        username: string;
        password_hash: string;
        role: string;
        team_id: number | null;
      }[]
    >`
      SELECT id, username, password_hash, role, team_id FROM users WHERE id = ${id};
    `;

    if (result.length === 0) {
      return null;
    }

    const row = result[0];
    return new User(this.db, row.id, row.username, row.password_hash, row.role, row.team_id);
  }

  public async byUsername(username: string): Promise<User | null> {
    const result = await this.db<
      {
        id: number;
        username: string;
        password_hash: string;
        role: string;
        team_id: number | null;
      }[]
    >`
      SELECT id, username, password_hash, role, team_id FROM users WHERE username = ${username};
    `;

    if (result.length === 0) {
      return null;
    }

    const row = result[0];
    return new User(this.db, row.id, row.username, row.password_hash, row.role, row.team_id);
  }

  public async all(): Promise<User[]> {
    const result = await this.db<
      {
        id: number;
        username: string;
        password_hash: string;
        role: string;
        team_id: number | null;
      }[]
    >`
      SELECT id, username, password_hash, role, team_id FROM users;
    `;

    return result.map(
      (row) => new User(this.db, row.id, row.username, row.password_hash, row.role, row.team_id)
    );
  }
}
