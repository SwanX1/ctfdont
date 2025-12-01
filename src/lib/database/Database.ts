import { SQL } from 'bun';
import { UserManager } from './UserManager';
import { AuthManager } from './AuthManager';
import { ChallengeManager } from './ChallengeManager';
import { TeamManager } from './TeamManager';

export class Database {
  private static instance: Database;
  public readonly db: SQL;
  public readonly users: UserManager;
  public readonly auth: AuthManager;
  public readonly teams: TeamManager;
  public readonly challenges: ChallengeManager;

  private constructor() {
    this.db = new SQL({
      // Connection options
      adapter: 'postgres',
      host: Bun.env.DATABASE_HOST ?? 'localhost',
      port: Number(Bun.env.DATABASE_PORT) || 5432,
      database: Bun.env.DATABASE_NAME ?? 'ctfdont',
      user: Bun.env.DATABASE_USER ?? 'ctfdont',
      password: Bun.env.DATABASE_PASSWORD ?? 'ctfdont',

      // Pool options
      max: 20,
      idleTimeout: 30,
      maxLifetime: 0,
      connectionTimeout: 30,

      // Generic connection options
      prepare: true,

      // PostgreSQL specific options
      connection: {
        transaction_timeout: 1000, // no query should run longer than 1 second
      },
    } satisfies SQL.PostgresOrMySQLOptions);

    this.users = new UserManager(this.db);
    this.auth = new AuthManager(this.db);
    this.teams = new TeamManager(this.db);
    this.challenges = new ChallengeManager(this.db);
  }

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  public async init() {
    // Dependencies:
    // auth depends on users
    // users depends on teams

    await this.teams.init().catch((err) => {
      throw new Error('Failed to initialize TeamManager', { cause: err });
    });
    await this.users.init().catch((err) => {
      throw new Error('Failed to initialize UserManager', { cause: err });
    });
    await this.auth.init().catch((err) => {
      throw new Error('Failed to initialize AuthManager', { cause: err });
    });
    await this.challenges.init().catch((err) => {
      throw new Error('Failed to initialize ChallengeManager', { cause: err });
    });
  }
}

export default Database.getInstance();
