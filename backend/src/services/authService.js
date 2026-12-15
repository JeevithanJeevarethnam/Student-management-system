import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';

export async function registerUser({ username, password }) {
  const exists = await User.exists({ username });
  if (exists) throw new AppError('That username is already in use.', 409);

  return User.create({
    username,
    password: await bcrypt.hash(password, 12),
    role: 'staff',
  });
}

export async function authenticateUser({ username, password }) {
  const user = await User.findOne({ username }).select('+password');
  const passwordMatches = user && (await bcrypt.compare(password, user.password));
  if (!passwordMatches || user.isActive === false) throw new AppError('Invalid username or password.', 401);

  return user;
}
