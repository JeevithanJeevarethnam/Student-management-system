import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
import { env } from '../config/env.js';
import AppError from '../utils/AppError.js';

export async function authenticate(req, res, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') || '');
  if (!match) throw new AppError('Authentication required.', 401);
  let payload;
  try { payload = jwt.verify(match[1], env.jwtSecret, { algorithms: ['HS256'] }); }
  catch { throw new AppError('Invalid or expired token.', 401); }
  if (!payload || !mongoose.isValidObjectId(payload.sub) || !Number.isInteger(payload.exp)) throw new AppError('Invalid or expired token.', 401);
  const user = await User.findById(payload.sub);
  if (!user || user.isActive === false) throw new AppError('Invalid or expired token.', 401);
  req.user = user;
  next();
}

export function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return next(new AppError('Forbidden.', 403));
    next();
  };
}
