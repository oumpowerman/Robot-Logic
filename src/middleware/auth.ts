import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';

import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

export interface AuthUserPayload {
  uid: string;
  email?: string;
  name?: string;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken | AuthUserPayload;
}

const SESSION_SIGNING_KEY: Buffer = crypto
  .createHash('sha256')
  .update(
    process.env.SESSION_SECRET ||
      `robologic-classroom-${firebaseConfig.projectId}-${firebaseConfig.appId}`
  )
  .digest();

export function hashClassroomPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyClassroomPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function signClassroomSessionToken(payload: {
  uid: string;
  email: string;
  name: string;
}): string {
  const body = {
    uid: payload.uid,
    email: payload.email,
    name: payload.name,
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const bodyB64 = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(bodyB64)
    .digest('base64url');
  return `cls.${bodyB64}.${sigB64}`;
}

export function verifyClassroomSessionToken(token: string): AuthUserPayload | null {
  if (!token.startsWith('cls.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, bodyB64, sigB64] = parts;

  const expectedSigB64 = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(bodyB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8')) as {
      uid?: string;
      email?: string;
      name?: string;
      exp?: number;
    };
    if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: parsed.email,
      name: parsed.name,
    };
  } catch {
    return null;
  }
}

export const CLASSROOM_COOKIE_NAME = 'robologic_cls_token';

export function extractClassroomCookieToken(req: Request): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [rawName, ...rest] = part.trim().split('=');
    if (rawName === CLASSROOM_COOKIE_NAME) {
      const val = rest.join('=').trim();
      return val ? decodeURIComponent(val) : null;
    }
  }
  return null;
}

export function setClassroomSessionCookie(res: Response, token: string) {
  const isSecure = process.env.NODE_ENV === 'production';
  res.setHeader(
    'Set-Cookie',
    `${CLASSROOM_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400${isSecure ? '; Secure' : ''}`
  );
}

export function clearClassroomSessionCookie(res: Response) {
  res.setHeader(
    'Set-Cookie',
    `${CLASSROOM_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice('Bearer '.length).trim();
  } else {
    token = extractClassroomCookieToken(req) ?? '';
  }

  if (!token) {
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
  }

  if (token.startsWith('cls.')) {
    const sessionUser = verifyClassroomSessionToken(token);
    if (!sessionUser) {
      return res.status(401).json({ error: 'เซสชันห้องเรียนหมดอายุ กรุณาเข้าสู่ระบบด้วยชื่อและรหัสผ่านอีกครั้ง' });
    }
    req.user = sessionUser;
    return next();
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;
    return next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'โทเค็นไม่ถูกต้องหรือหมดอายุ กรุณาเข้าสู่ระบบใหม่' });
  }
};
