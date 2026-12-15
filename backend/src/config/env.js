import dotenv from 'dotenv';

dotenv.config();

const required = ['MONGODB_URI', 'JWT_SECRET'];
const missing = required.filter((name) => !process.env[name]?.trim());

if (missing.length > 0) {
  throw new Error(`Missing required environment variable(s): ${missing.join(', ')}.`);
}

const port = Number(process.env.PORT ?? '5000');
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port number.');
}
if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters in production.');
try { const url = new URL(process.env.CLIENT_URL ?? 'http://localhost:5173'); if (!['http:', 'https:'].includes(url.protocol) || url.origin !== (process.env.CLIENT_URL ?? 'http://localhost:5173')) throw new Error(); }
catch { throw new Error('CLIENT_URL must be an HTTP(S) origin.'); }

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port,
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:5173',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
});
