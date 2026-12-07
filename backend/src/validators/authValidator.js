import AppError from '../utils/AppError.js';

export function validateCredentials(body) {
  const { username, password } = body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password || username.trim().length > 50 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new AppError('Username and password are required.', 400);
  }

  return { username: username.trim().toLowerCase(), password };
}

export function validateRegistration(credentials) {
  const validated = validateCredentials(credentials);
  if (validated.password.length < 8) {
    throw new AppError('Password must contain at least 8 characters.', 400);
  }
  return validated;
}
