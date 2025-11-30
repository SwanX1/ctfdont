import { SQL } from 'bun';
import { UserManager } from './UserManager';

export class Database {
  private static instance: Database;
  public readonly db: SQL;
  public readonly users: UserManager;

  private constructor() {
    this.db = new SQL({
      // Bun handles this environment variable internally, but just to be safe...
      url: process.env.DATABASE_URL ?? 'sqlite://:memory:',

      // Pool options
      max: 20,
      idleTimeout: 30,
      maxLifetime: 0,
      connectionTimeout: 30,

      // Generic connection options
      prepare: true,
      readwrite: true,
      strict: true,

      // PostgreSQL specific options
      connection: {
        transaction_timeout: 1000, // no query should run longer than 1 second
      },

      // Event handlers
      onclose(err) {
        if (err) {
          console.error('Database connection closed with error:', err);
        } else {
          console.log('Database connection closed.');
        }
      },

      onconnect(err) {
        if (err) {
          console.error('Failed to connect to the database:', err);
        } else {
          console.log('Database connection established.');
        }
      },
    });
    this.users = new UserManager(this.db);
  }

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  public async init() {
    await this.users.init();
  }
}

export default Database.getInstance();
