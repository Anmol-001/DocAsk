import dotenv from 'dotenv';

// Load .env before any other backend module reads process.env.
// server.ts imports this file first; module-level reads elsewhere would otherwise
// run before dotenv.config() because imports are evaluated before the importing file's body.
dotenv.config();

/** Read a required environment variable, failing with a message that says what is missing. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}. Set it in .env or your host's environment settings (see README).`);
  }
  return value;
}
