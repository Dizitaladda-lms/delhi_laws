import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  BLOG_SESSION_COOKIE,
  normalizeRole,
  signBlogToken,
} from "@/lib/blog/auth";
import type { AuthUser, UserRole } from "@/lib/blog/types";

function verifyPasswordHash(plain: string, stored: string): boolean {
  if (stored.startsWith("sha256:")) {
    const expected = stored.slice(7);
    const actual = crypto.createHash("sha256").update(plain).digest("hex");
    return crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
  }
  return plain === stored;
}

function getEnvCredentialAccounts(): Array<{
  id: string;
  email: string;
  password: string;
  name: string;
  role: UserRole;
}> {
  const accounts: Array<{
    id: string;
    email: string;
    password: string;
    name: string;
    role: UserRole;
  }> = [];

  if (process.env.BLOG_PORTAL_ID && process.env.BLOG_PORTAL_PASSWORD) {
    accounts.push({
      id: "env-blog-portal",
      email: process.env.BLOG_PORTAL_ID.trim().toLowerCase(),
      password: process.env.BLOG_PORTAL_PASSWORD,
      name: "Blog Portal Admin",
      role: "admin",
    });
  }
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    accounts.push({
      id: "env-admin",
      email: process.env.ADMIN_EMAIL.toLowerCase(),
      password: process.env.ADMIN_PASSWORD,
      name: "Admin",
      role: "admin",
    });
  }
  if (process.env.SEO_ADMIN_EMAIL && process.env.SEO_ADMIN_PASSWORD) {
    accounts.push({
      id: "env-seoadmin",
      email: process.env.SEO_ADMIN_EMAIL.toLowerCase(),
      password: process.env.SEO_ADMIN_PASSWORD,
      name: "SEO Admin",
      role: "seoadmin",
    });
  }
  return accounts;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      id?: string;
      email?: string;
      password?: string;
    };
    const identifier = (body.email || body.id || "").trim().toLowerCase();
    const password = body.password || "";

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, message: "Portal ID / Email and password are required.", data: null },
        { status: 400 }
      );
    }

    let matchedUser: AuthUser | null = null;

    // 1. Check Prisma User table (Neon PostgreSQL) if DATABASE_URL is configured
    if (process.env.DATABASE_URL) {
      try {
        const dbUser = await prisma.user.findUnique({ where: { email: identifier } });
        if (dbUser && dbUser.password && verifyPasswordHash(password, dbUser.password)) {
          matchedUser = {
            id: dbUser.id,
            email: dbUser.email,
            name: dbUser.name || dbUser.email,
            role: normalizeRole(dbUser.role),
          };
        }
      } catch {
        // Fall through to env credentials
      }
    }

    // 2. Check environment-configured portal / admin / seoadmin accounts
    if (!matchedUser) {
      const envAccount = getEnvCredentialAccounts().find(
        (acc) => acc.email === identifier && acc.password === password
      );
      if (envAccount) {
        matchedUser = {
          id: envAccount.id,
          email: envAccount.email,
          name: envAccount.name,
          role: envAccount.role,
        };
      }
    }

    if (!matchedUser) {
      return NextResponse.json(
        { success: false, message: "Invalid email or password.", data: null },
        { status: 401 }
      );
    }

    const token = await signBlogToken(matchedUser);
    const response = NextResponse.json({
      success: true,
      message: "Signed in successfully.",
      data: { user: matchedUser, token },
    });

    response.cookies.set(BLOG_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { success: false, message: "Authentication failed.", data: null },
      { status: 500 }
    );
  }
}
