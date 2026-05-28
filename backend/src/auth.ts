import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { query } from './db.js';

export type AuthUser = {
  id: number;
  email: string;
  name: string;
};

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

const secret = process.env.TOKEN_SECRET ?? 'local-token-secret';

function base64Url(input: Buffer | string) {
  return Buffer.from(input).toString('base64url');
}

function sign(payload: string) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

export function createToken(user: AuthUser) {
  const body = base64Url(JSON.stringify({ id: user.id, email: user.email, name: user.name }));
  return `${body}.${sign(body)}`;
}

export function verifyToken(token: string): AuthUser | null {
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;
  const expected = sign(body);
  const safeA = Buffer.from(signature);
  const safeB = Buffer.from(expected);
  if (safeA.length !== safeB.length || !crypto.timingSafeEqual(safeA, safeB)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as AuthUser;
    if (!parsed.id || !parsed.email || !parsed.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
  return { salt, hash: hash.toString('hex') };
}

export async function verifyPassword(password: string, salt: string, storedHash: string) {
  const hash = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
  const left = Buffer.from(hash.toString('hex'));
  const right = Buffer.from(storedHash);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  const payload = token ? verifyToken(token) : null;

  if (!payload) {
    res.status(401).json({ message: 'Требуется вход в аккаунт' });
    return;
  }

  const user = await query<AuthUser>('SELECT id, email, name FROM users WHERE id = $1', [payload.id]);
  if (!user.rows[0]) {
    res.status(401).json({ message: 'Аккаунт не найден' });
    return;
  }

  req.user = user.rows[0];
  next();
}
