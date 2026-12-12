import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import {
  ADMIN_COOKIE_NAME,
  checkLoginRateLimit,
  recordFailedLogin,
  clearLoginAttempts,
  createAdminSessionToken,
  requireAdminSession,
} from "@/lib/admin-session";

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

export async function GET(req: NextRequest) {
  const session = requireAdminSession(req);
  if (!session.authenticated) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({ authenticated: true, username: session.username });
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!checkLoginRateLimit(ip)) {
    return NextResponse.json(
      { success: false, error: "Too many failed login attempts. Please try again in 15 minutes." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const username = String(body.username || "").trim();
    const password = String(body.password || "").trim();

    const expectedUser = (process.env.ADMIN_USERNAME || "").trim();
    const expectedPass = (process.env.ADMIN_PASSWORD || "").trim();

    if (!expectedUser || !expectedPass) {
      return NextResponse.json(
        { success: false, error: "Admin credentials are not configured on the server." },
        { status: 500 }
      );
    }

    if (!safeEqual(username, expectedUser) || !safeEqual(password, expectedPass)) {
      recordFailedLogin(ip);
      return NextResponse.json(
        { success: false, error: "Invalid admin username or password" },
        { status: 401 }
      );
    }

    const token = createAdminSessionToken(username);
    if (!token) {
      return NextResponse.json(
        { success: false, error: "SERVER_AUTH_SECRET is not configured on the server." },
        { status: 500 }
      );
    }

    clearLoginAttempts(ip);
    const res = NextResponse.json({ success: true, username });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 8 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.json({ success: false, error: "Invalid request." }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
