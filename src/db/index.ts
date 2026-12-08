import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _schemaInitPromise: Promise<void> | undefined;
}

function getConnectionString(): string | undefined {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    undefined
  );
}

export function hasDatabaseConfig(): boolean {
  return Boolean(getConnectionString() || process.env.SQL_HOST);
}

export const createPool = () => {
  if (!global._postgresPool) {
    const connectionString = getConnectionString();
    const isServerless = Boolean(process.env.VERCEL);

    if (connectionString) {
      const isLocal =
        connectionString.includes('localhost') ||
        connectionString.includes('127.0.0.1') ||
        connectionString.includes('sslmode=disable');

      global._postgresPool = new Pool({
        connectionString,
        ssl: isLocal ? false : { rejectUnauthorized: false },
        max: isServerless ? 5 : 40,
        idleTimeoutMillis: isServerless ? 10000 : 30000,
        connectionTimeoutMillis: isServerless ? 6000 : 15000,
      });
    } else {
      global._postgresPool = new Pool({
        host: process.env.SQL_HOST,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        max: isServerless ? 5 : 40,
        idleTimeoutMillis: isServerless ? 10000 : 30000,
        connectionTimeoutMillis: isServerless ? 6000 : 15000,
      });
    }

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

export async function ensureDatabaseSchema(): Promise<void> {
  if (!hasDatabaseConfig()) return;
  if (!global._schemaInitPromise) {
    global._schemaInitPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id serial PRIMARY KEY,
          uid text NOT NULL UNIQUE,
          email text NOT NULL,
          display_name text NOT NULL,
          password_hash text,
          role text NOT NULL DEFAULT 'student',
          classroom text NOT NULL DEFAULT 'ม.1/1',
          total_score integer NOT NULL DEFAULT 0,
          coins integer NOT NULL DEFAULT 0,
          highest_stage integer NOT NULL DEFAULT 1,
          total_stars integer NOT NULL DEFAULT 0,
          daily_streak integer NOT NULL DEFAULT 0,
          last_daily_date text,
          duel_wins integer NOT NULL DEFAULT 0,
          robot_config text NOT NULL DEFAULT '{"chassis":"mint","hat":"none","visor":"happy","trail":"spark"}',
          unlocked_items text NOT NULL DEFAULT '["chassis_mint","visor_happy","trail_spark"]',
          created_at timestamp NOT NULL DEFAULT now(),
          updated_at timestamp NOT NULL DEFAULT now()
        );

        ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash text;

        CREATE TABLE IF NOT EXISTS stage_progress (
          id serial PRIMARY KEY,
          user_uid text NOT NULL,
          stage_number integer NOT NULL,
          stars integer NOT NULL DEFAULT 1,
          best_blocks integer NOT NULL,
          best_score integer NOT NULL DEFAULT 0,
          attempts integer NOT NULL DEFAULT 1,
          completed_at timestamp NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS stage_progress_user_stage_idx
          ON stage_progress (user_uid, stage_number);

        CREATE TABLE IF NOT EXISTS daily_completions (
          id serial PRIMARY KEY,
          user_uid text NOT NULL,
          challenge_date text NOT NULL,
          score integer NOT NULL,
          blocks_used integer NOT NULL,
          quiz_correct boolean NOT NULL DEFAULT true,
          completed_at timestamp NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX IF NOT EXISTS daily_completions_user_date_idx
          ON daily_completions (user_uid, challenge_date);

        CREATE TABLE IF NOT EXISTS homework_assignments (
          id serial PRIMARY KEY,
          title text NOT NULL,
          description text NOT NULL,
          classroom text NOT NULL DEFAULT 'ทุกห้อง',
          target_stage integer NOT NULL DEFAULT 1,
          max_blocks integer NOT NULL DEFAULT 12,
          due_date text NOT NULL,
          teacher_uid text NOT NULL,
          teacher_name text NOT NULL,
          created_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS homework_submissions (
          id serial PRIMARY KEY,
          assignment_id integer NOT NULL REFERENCES homework_assignments(id),
          student_uid text NOT NULL,
          student_name text NOT NULL,
          classroom text NOT NULL,
          stage_number integer NOT NULL,
          blocks_json text NOT NULL,
          blocks_count integer NOT NULL,
          note text NOT NULL DEFAULT '',
          status text NOT NULL DEFAULT 'submitted',
          grade integer,
          teacher_feedback text NOT NULL DEFAULT '',
          submitted_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS chat_messages (
          id serial PRIMARY KEY,
          group_id text NOT NULL,
          sender_uid text NOT NULL,
          sender_name text NOT NULL,
          sender_role text NOT NULL DEFAULT 'student',
          message text NOT NULL,
          created_at timestamp NOT NULL DEFAULT now()
        );

        CREATE TABLE IF NOT EXISTS reward_redemptions (
          id serial PRIMARY KEY,
          user_uid text NOT NULL,
          user_name text NOT NULL,
          reward_id text NOT NULL,
          reward_title text NOT NULL,
          cost_coins integer NOT NULL,
          redeemed_at timestamp NOT NULL DEFAULT now()
        );
      `);
    })().catch((err) => {
      global._schemaInitPromise = undefined;
      throw err;
    });
  }
  await global._schemaInitPromise;
}
