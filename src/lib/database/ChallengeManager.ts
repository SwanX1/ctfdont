import { sql, type SQL } from 'bun';

interface Challenge {
  id: number;
  name: string;
  description: string;
  visible: boolean;

  extras: Record<string, string>;
  flags: Flag[];
}

interface Flag {
  id: number;
  flag: string;
  type: string;
}

export class ChallengeManager {
  constructor(private db: SQL) {}

  public async init() {
    await this.db`
      CREATE TABLE IF NOT EXISTS challenges (
        id SERIAL PRIMARY KEY,
        name VARCHAR(1000) NOT NULL,
        description VARCHAR(2000) NOT NULL,
        visible BOOLEAN NOT NULL DEFAULT FALSE
      )
    `;

    await this.db`
      CREATE TABLE IF NOT EXISTS challenges_extras (
        challenge_id INTEGER NOT NULL,
        key VARCHAR(1000) NOT NULL,
        value VARCHAR(2000) NOT NULL,

        FOREIGN KEY (challenge_id) REFERENCES challenges (id) ON DELETE CASCADE,
        PRIMARY KEY (challenge_id, key)
      )
    `;

    await this.db`
      CREATE TABLE IF NOT EXISTS flags (
        id SERIAL PRIMARY KEY,
        challenge_id INTEGER NOT NULL,
        flag VARCHAR(2000) NOT NULL,
        -- e.g., static, dynamic, regex. Resolved dynamically in application code.
        type VARCHAR(100) DEFAULT 'static' NOT NULL,

        FOREIGN KEY (challenge_id) REFERENCES challenges (id) ON DELETE CASCADE
      )
    `;
  }

  public async createChallenge(name: string, description: string): Promise<Challenge['id']> {
    const result = await this.db<{ id: number }[]>`
      INSERT INTO challenges (name, description) VALUES (${name}, ${description}) RETURNING id;
    `;
    const challengeId = result[0].id;
    return challengeId;
  }

  public async getChallengeById(id: number): Promise<Challenge | null> {
    const result = await this.db<Challenge[]>`
      SELECT
        c.id,
        c.name,
        c.description,
        c.visible,
        COALESCE(
          jsonb_object_agg(ce.key, ce.value)
            FILTER (WHERE ce.key IS NOT NULL),
          '{}'::jsonb
        ) AS extras,
        COALESCE(
          jsonb_agg(
            DISTINCT jsonb_build_object(
              'id', f.id,
              'flag', f.flag,
              'type', f.type
            )
          ) FILTER (WHERE f.id IS NOT NULL),
          '[]'::jsonb
        ) AS flags
      FROM challenges c
      LEFT JOIN challenges_extras ce ON c.id = ce.challenge_id
      LEFT JOIN flags f ON c.id = f.challenge_id
      WHERE c.id = ${id}
      GROUP BY c.id, c.name, c.description, c.visible;
    `;

    if (result.length === 0) {
      return null;
    }

    const row = result[0];

    return {
      id: row.id,
      name: row.name,
      description: row.description,
      visible: row.visible,
      extras: row.extras ?? {},
      flags: (row.flags ?? []).map((f) => ({
        id: f.id,
        flag: f.flag,
        type: f.type,
      })),
    };
  }

  public async getAllChallenges(): Promise<Challenge[]> {
    const result = await this.db<Challenge[]>`
      SELECT
        c.id,
        c.name,
        c.description,
        c.visible,
        COALESCE(
          jsonb_object_agg(ce.key, ce.value)
            FILTER (WHERE ce.key IS NOT NULL),
          '{}'::jsonb
        ) AS extras,
        COALESCE(
          jsonb_agg(
            DISTINCT jsonb_build_object(
              'id', f.id,
              'flag', f.flag,
              'type', f.type
            )
          ) FILTER (WHERE f.id IS NOT NULL),
          '[]'::jsonb
        ) AS flags
      FROM challenges c
      LEFT JOIN challenges_extras ce ON c.id = ce.challenge_id
      LEFT JOIN flags f ON c.id = f.challenge_id
      GROUP BY c.id, c.name, c.description, c.visible;
    `;

    return result.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      visible: row.visible,
      extras: row.extras ?? {},
      flags: (row.flags ?? []).map((f) => ({
        id: f.id,
        flag: f.flag,
        type: f.type,
      })),
    }));
  }

  public async deleteChallenge(challengeId: number): Promise<void> {
    await this.db`
      DELETE FROM challenges WHERE id = ${challengeId};
    `;
  }

  public async setChallengeData(
    challengeId: number,
    data: Partial<Pick<Challenge, 'description' | 'name' | 'visible'>>
  ): Promise<void> {
    await this.db`
      UPDATE challenges
      SET ${sql(data, 'description', 'name', 'visible')}
      WHERE id = ${challengeId};
    `;
  }

  /**
   * Set an extra key-value pair for a challenge.
   * @param value If null, the extra will be deleted.
   */
  public async setChallengeExtra(
    challengeId: number,
    key: string,
    value: string | null
  ): Promise<void> {
    if (value === null) {
      await this.db`
        DELETE FROM challenges_extras WHERE challenge_id = ${challengeId} AND key = ${key};
      `;
    } else {
      await this.db`
        INSERT INTO challenges_extras (challenge_id, key, value)
        VALUES (${challengeId}, ${key}, ${value})
        ON CONFLICT (challenge_id, key) DO UPDATE SET value = EXCLUDED.value;
      `;
    }
  }

  /**
   * Add a flag to a challenge.
   */
  public async addFlagToChallenge(
    challengeId: number,
    flag: string,
    type: string = 'static'
  ): Promise<number> {
    const result = await this.db<{ id: number }[]>`
      INSERT INTO flags (challenge_id, flag, type)
      VALUES (${challengeId}, ${flag}, ${type})
      RETURNING id;
    `;
    return result[0].id;
  }

  public async removeFlags(challengeId: number): Promise<void> {
    await this.db`
      DELETE FROM flags WHERE challenge_id = ${challengeId};
    `;
  }
}
