import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export function createToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), username: user.username, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export function publicUser(user) {
  return { id: user._id, username: user.username, role: user.role };
}
