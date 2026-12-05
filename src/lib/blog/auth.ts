import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import type { AuthUser, UserRole } from "./types";

export const BLOG_SESSION_COOKIE = "dls_blog_session";

// Ephemeral fallback only for non-production local runs when JWT_SECRET is omitted
const globalForJwt = globalThis as unknown as { __devJwtSecret?: Uint8Array };

function getJwtSecret(): Uint8Array {
  const configured = process.env.JWT_SECRET || process.env.NEXTAUTH_SECRET;
  if (configured && configured.length >= 16) {
    return new TextEncoder().encode(configured);
  }
  if (process.env.NODE_ENV === "production" && !configured) {
    throw new Error("JWT_SECRET environment variable must be configured in production.");
  }
  if (!globalForJwt.__devJwtSecret) {
    const randomBytes = new Uint8Array(32);
    crypto.getRandomValues(randomBytes);
    globalForJwt.__devJwtSecret = randomBytes;
  }
  return globalForJwt.__devJwtSecret;
}

export function normalizeRole(role: unknown): UserRole {
  if (typeof role !== "string") return "user";
  const lower = role.trim().toLowerCase();
  if (lower === "admin") return "admin";
  if (lower === "seoadmin" || lower === "seo_admin") return "seoadmin";
  return "user";
}

export function isBlogEditorRole(role: UserRole | undefined | null): boolean {
  return role === "admin" || role === "seoadmin";
}

export async function signBlogToken(user: AuthUser, expiresIn = "7d"): Promise<string> {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getJwtSecret());
}

export async function verifyBlogToken(token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub || typeof payload.email !== "string") return null;
    return {
      id: payload.sub,
      email: payload.email,
      name: typeof payload.name === "string" ? payload.name : payload.email,
      role: normalizeRole(payload.role),
    };
  } catch {
    return null;
  }
}

export async function getAuthUserFromRequest(request: NextRequest | Request): Promise<AuthUser | null> {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const user = await verifyBlogToken(token);
      if (user) return user;
    }
  }

  // Try NextRequest cookies first, otherwise parse Cookie header
  if ("cookies" in request && typeof request.cookies?.get === "function") {
    const cookieToken = request.cookies.get(BLOG_SESSION_COOKIE)?.value;
    if (cookieToken) return verifyBlogToken(cookieToken);
  }

  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${BLOG_SESSION_COOKIE}=`));
  if (match) {
    const token = decodeURIComponent(match.slice(BLOG_SESSION_COOKIE.length + 1));
    return verifyBlogToken(token);
  }

  return null;
}

export async function getServerBlogSession(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(BLOG_SESSION_COOKIE)?.value;
    if (!token) return null;
    return verifyBlogToken(token);
  } catch {
    return null;
  }
}
