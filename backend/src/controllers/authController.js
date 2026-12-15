import { authenticateUser, registerUser } from '../services/authService.js';
import { createToken, publicUser } from '../utils/auth.js';
import { validateCredentials, validateRegistration } from '../validators/authValidator.js';
import { audit } from '../services/auditService.js';

function authResponse(message, user) {
  return { message, token: createToken(user), user: publicUser(user) };
}

export async function register(req, res) {
  const user = await registerUser(validateRegistration(req.body));
  await audit(req.user.id, 'create', 'user', user.id);
  res.status(201).json({ message: 'Account created successfully.', user: publicUser(user) });
}

export async function login(req, res) {
  const user = await authenticateUser(validateCredentials(req.body));
  res.json(authResponse('Login successful.', user));
}
