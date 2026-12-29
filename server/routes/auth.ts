import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { Router } from 'express';
import { z } from 'zod';
import {
  createSession,
  createStarterGlossary,
  defaultPreferences,
  deleteAllUserData,
  deleteSession,
  getUserBySessionToken,
  hashPassword,
  hashToken,
  loadDb,
  makeId,
  saveDb,
  toSafeUser,
  verifyPassword,
  type StoredUser,
} from '../store.ts';

export const SESSION_COOKIE = 'lb_session';

export interface AuthedRequest extends Request {
  user?: StoredUser;
  sessionToken?: string;
}

function getCookieSecureFlag(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim() === 'https';
  }
  return req.secure;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secure = getCookieSecureFlag(req);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${7 * 24 * 60 * 60}`,
    secure ? 'Secure' : '',
    secure ? 'SameSite=None' : 'SameSite=Lax',
    secure ? 'Partitioned' : '',
  ].filter(Boolean);
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = getCookieSecureFlag(req);
  const parts = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
    secure ? 'Secure' : '',
    secure ? 'SameSite=None' : 'SameSite=Lax',
    secure ? 'Partitioned' : '',
  ].filter(Boolean);
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractToken(req: Request): { token: string | null; fromCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, fromCookie: false };
  }
  const cookies = (req as Request & { cookies?: Record<string, string> }).cookies;
  if (cookies && typeof cookies[SESSION_COOKIE] === 'string' && cookies[SESSION_COOKIE]) {
    return { token: cookies[SESSION_COOKIE], fromCookie: true };
  }
  return { token: null, fromCookie: false };
}

function verifySameOriginIfCookie(req: Request, fromCookie: boolean): boolean {
  if (!fromCookie) return true;
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) return true;
  if (req.headers['x-requested-with'] === 'LinguaBridge') return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const forwardedHost = req.headers['x-forwarded-host'];
    const host = (typeof forwardedHost === 'string' ? forwardedHost.split(',')[0].trim() : '') || req.headers.host || '';
    return originHost === host;
  } catch {
    return false;
  }
}

export function attachOptionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const { token, fromCookie } = extractToken(req);
  if (token && verifySameOriginIfCookie(req, fromCookie)) {
    const user = getUserBySessionToken(token);
    if (user) {
      req.user = user;
      req.sessionToken = token;
    }
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const { token, fromCookie } = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to access this feature.' });
    return;
  }
  if (!verifySameOriginIfCookie(req, fromCookie)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    return;
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(1, 'Please enter your password.').max(128),
});

const preferencesSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  preferredLang: z.string().min(2).max(10).optional(),
  defaultSourceLang: z.string().min(2).max(10).optional(),
  defaultTargetLang: z.string().min(2).max(10).optional(),
  voiceId: z.enum(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']).optional(),
  speechRate: z.number().min(0.6).max(1.8).optional(),
  autoPlayTranslation: z.boolean().optional(),
  saveHistory: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
  learningReminders: z.boolean().optional(),
  glossaryAutoApply: z.boolean().optional(),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferences: preferencesSchema.optional(),
});

const resetRequestSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
});

const resetConfirmSchema = z.object({
  token: z.string().trim().min(16).max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Please confirm your password to delete your account.').max(128),
});

export const authRouter = Router();

authRouter.post('/register', (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const db = loadDb();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    return;
  }
  const { hash, salt } = hashPassword(parsed.data.password);
  const newUser: StoredUser = {
    id: makeId('usr'),
    name: parsed.data.name,
    email,
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: new Date().toISOString(),
    preferences: defaultPreferences(),
  };
  db.users.push(newUser);
  saveDb(db);
  createStarterGlossary(newUser.id);

  const session = createSession(newUser.id);
  setSessionCookie(req, res, session.token);
  res.status(201).json({ user: toSafeUser(newUser), token: session.token });
});

authRouter.post('/login', (req: Request, res: Response) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const db = loadDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash, user.passwordSalt)) {
    res.status(401).json({ error: 'Incorrect email or password.' });
    return;
  }
  const session = createSession(user.id);
  setSessionCookie(req, res, session.token);
  res.json({ user: toSafeUser(user), token: session.token });
});

authRouter.post('/logout', (req: AuthedRequest, res: Response) => {
  const { token } = extractToken(req);
  if (token) {
    deleteSession(token);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: toSafeUser(req.user!) });
});

authRouter.patch('/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
    return;
  }
  const db = loadDb();
  const user = db.users.find((u) => u.id === req.user!.id);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (parsed.data.name) {
    user.name = parsed.data.name;
  }
  if (parsed.data.preferences) {
    user.preferences = {
      ...defaultPreferences(),
      ...user.preferences,
      ...parsed.data.preferences,
    };
  }
  saveDb(db);
  res.json({ user: toSafeUser(user) });
});

authRouter.post('/password-reset/request', (req: Request, res: Response) => {
  const parsed = resetRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter a valid email.' });
    return;
  }
  const email = parsed.data.email.toLowerCase();
  const db = loadDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    // Avoid account enumeration while keeping feedback honest
    res.json({
      message: 'If an account matches that email, a reset token has been issued.',
    });
    return;
  }
  const token = crypto.randomBytes(24).toString('hex');
  db.resetTokens = db.resetTokens.filter((t) => t.userId !== user.id);
  db.resetTokens.push({
    tokenHash: hashToken(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  });
  saveDb(db);
  res.json({
    message:
      'Because outbound email delivery is not configured in this workspace, your one-time reset token is shown below for immediate verification (valid for 15 minutes).',
    resetToken: token,
  });
});

authRouter.post('/password-reset/confirm', (req: Request, res: Response) => {
  const parsed = resetConfirmSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
    return;
  }
  const db = loadDb();
  const tokenHash = hashToken(parsed.data.token);
  const record = db.resetTokens.find((t) => t.tokenHash === tokenHash);
  if (!record || new Date(record.expiresAt).getTime() <= Date.now()) {
    res.status(400).json({ error: 'This reset token is invalid or has expired.' });
    return;
  }
  const user = db.users.find((u) => u.id === record.userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const { hash, salt } = hashPassword(parsed.data.newPassword);
  user.passwordHash = hash;
  user.passwordSalt = salt;
  db.resetTokens = db.resetTokens.filter((t) => t.userId !== user.id);
  db.sessions = db.sessions.filter((s) => s.userId !== user.id);
  saveDb(db);
  res.json({ ok: true, message: 'Password updated successfully. Please sign in with your new password.' });
});

authRouter.delete('/account', requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = deleteAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Password confirmation required.' });
    return;
  }
  if (!verifyPassword(parsed.data.password, req.user!.passwordHash, req.user!.passwordSalt)) {
    res.status(403).json({ error: 'Incorrect password. Account was not deleted.' });
    return;
  }
  deleteAllUserData(req.user!.id);
  clearSessionCookie(req, res);
  res.json({ ok: true });
});
