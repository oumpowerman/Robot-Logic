import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';

import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

export interface AuthUserPayload {
  uid: string;
  email?: string;
  name?: string;
  schoolId?: number;
  role?: 'student' | 'teacher';
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken | AuthUserPayload;
  superAdmin?: { authenticated: true };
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

export function timingSafeSecretEquals(input: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(input, 'utf8').digest();
  const b = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(a, b);
}

export function signClassroomSessionToken(payload: {
  uid: string;
  email: string;
  name: string;
  schoolId?: number;
  role?: 'student' | 'teacher';
}): string {
  const body = {
    uid: payload.uid,
    email: payload.email,
    name: payload.name,
    schoolId: payload.schoolId,
    role: payload.role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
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
      schoolId?: number;
      role?: 'student' | 'teacher';
      exp?: number;
    };
    if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: parsed.email,
      name: parsed.name,
      schoolId: typeof parsed.schoolId === 'number' ? parsed.schoolId : undefined,
      role: parsed.role === 'teacher' ? 'teacher' : 'student',
    };
  } catch {
    return null;
  }
}

export function signSuperAdminToken(): string {
  const body = {
    scope: 'super_admin',
    iat: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000,
  };
  const bodyB64 = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sigB64 = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(`super:${bodyB64}`)
    .digest('base64url');
  return `sup.${bodyB64}.${sigB64}`;
}

export function verifySuperAdminToken(token: string): boolean {
  if (!token.startsWith('sup.')) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [, bodyB64, sigB64] = parts;

  const expectedSigB64 = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(`super:${bodyB64}`)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSigB64, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8')) as {
      scope?: string;
      exp?: number;
    };
    return parsed.scope === 'super_admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export const CLASSROOM_COOKIE_NAME = 'robologic_cls_token';
export const SUPER_ADMIN_COOKIE_NAME = 'robologic_sup_token';

function extractCookieByName(req: Request, cookieName: string): string | null {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [rawName, ...rest] = part.trim().split('=');
    if (rawName === cookieName) {
      const val = rest.join('=').trim();
      return val ? decodeURIComponent(val) : null;
    }
  }
  return null;
}

export function extractClassroomCookieToken(req: Request): string | null {
  return extractCookieByName(req, CLASSROOM_COOKIE_NAME);
}

export function extractSuperAdminCookieToken(req: Request): string | null {
  return extractCookieByName(req, SUPER_ADMIN_COOKIE_NAME);
}

export function setClassroomSessionCookie(res: Response, token: string) {
  const isSecure = process.env.NODE_ENV === 'production';
  res.append(
    'Set-Cookie',
    `${CLASSROOM_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${isSecure ? '; Secure' : ''}`
  );
}

export function clearClassroomSessionCookie(res: Response) {
  res.append(
    'Set-Cookie',
    `${CLASSROOM_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export function setSuperAdminSessionCookie(res: Response, token: string) {
  const isSecure = process.env.NODE_ENV === 'production';
  res.append(
    'Set-Cookie',
    `${SUPER_ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${isSecure ? '; Secure' : ''}`
  );
}

export function clearSuperAdminSessionCookie(res: Response) {
  res.append(
    'Set-Cookie',
    `${SUPER_ADMIN_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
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
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบโรงเรียนก่อนดำเนินการ' });
  }

  if (token.startsWith('cls.')) {
    const sessionUser = verifyClassroomSessionToken(token);
    if (!sessionUser) {
      return res.status(401).json({
        error: 'เซสชันห้องเรียนหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง',
      });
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

export const requireSuperAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  let token = '';
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice('Bearer '.length).trim();
  } else {
    token = extractSuperAdminCookieToken(req) ?? '';
  }

  if (!token || !verifySuperAdminToken(token)) {
    return res.status(401).json({ error: 'ต้องยืนยันสิทธิ์ Super Admin ก่อนเข้าถึงข้อมูลนี้' });
  }

  req.superAdmin = { authenticated: true };
  return next();
};
