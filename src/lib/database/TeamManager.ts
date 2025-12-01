import type { SQL } from 'bun';

interface Team {
  id: number;
  name: string;
}

export class TeamManager {
  constructor(private db: SQL) {}

  public async init() {
    await this.db`
      CREATE TABLE IF NOT EXISTS teams (
        id SERIAL PRIMARY KEY,
        name VARCHAR(1000) UNIQUE NOT NULL
      );
    `;
  }

  public async createTeam(name: string): Promise<Team['id']> {
    if (name.length === 0) {
      throw new Error('Team name cannot be empty');
    }

    if (name.length > 1000) {
      throw new Error('Team name cannot exceed 1000 characters');
    }

    const result = await this.db<Pick<Team, 'id'>[]>`
      INSERT INTO teams (name) VALUES (${name}) RETURNING id;
    `;
    return result[0].id;
  }

  public async getTeamById(id: number): Promise<Team | null> {
    const result = await this.db<Team[]>`
      SELECT id, name FROM teams WHERE id = ${id};
    `;
    if (result.length === 0) {
      return null;
    }
    return result[0];
  }

  public async all(): Promise<Team[]> {
    const result = await this.db<Team[]>`
      SELECT id, name FROM teams;
    `;
    return result;
  }
}
