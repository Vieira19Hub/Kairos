import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SignJWT } from "jose";
import { findOrCreateUser } from "@/lib/db/adminUsers";
import { logAuditEvent } from "@/lib/audit/auditLog";

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:20128";
const JWT_SECRET = process.env.JWT_SECRET;

interface GoogleTokenResponse {
  access_token?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

interface GoogleUserInfo {
  id?: string;
  email?: string;
  name?: string;
  picture?: string;
  email_verified?: boolean;
}

async function getGoogleTokens(code: string): Promise<GoogleTokenResponse> {
  const redirectUri = `${APP_URL}/api/auth/google/callback`;

  const params = new URLSearchParams();
  params.set("client_id", GOOGLE_CLIENT_ID || "");
  params.set("client_secret", GOOGLE_CLIENT_SECRET || "");
  params.set("code", code);
  params.set("grant_type", "authorization_code");
  params.set("redirect_uri", redirectUri);

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  return response.json();
}

async function getGoogleUserInfo(accessToken: string): Promise<GoogleUserInfo> {
  const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  return response.json();
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");

  const cookieStore = await cookies();
  const storedState = cookieStore.get("oauth_state")?.value;

  cookieStore.delete("oauth_state");

  if (error) {
    return NextResponse.redirect(new URL("/login?error=oauth_error", request.url));
  }

  if (!code || !state || !storedState || state !== storedState) {
    return NextResponse.redirect(new URL("/login?error=invalid_state", request.url));
  }

  if (!JWT_SECRET) {
    return NextResponse.json(
      { error: "Server misconfigured: JWT_SECRET not set" },
      { status: 500 }
    );
  }

  try {
    const tokenData = await getGoogleTokens(code);
    if (!tokenData.access_token) {
      console.error("[GOOGLE_OAUTH] Failed to get tokens:", tokenData);
      return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
    }

    const userInfo = await getGoogleUserInfo(tokenData.access_token);
    if (!userInfo.email) {
      return NextResponse.redirect(new URL("/login?error=no_email", request.url));
    }

    const user = await findOrCreateUser({
      email: userInfo.email,
      name: userInfo.name,
      avatar_url: userInfo.picture,
      provider: "google",
      provider_id: userInfo.id || "",
    });

    const secret = new TextEncoder().encode(JWT_SECRET);
    const token = await new SignJWT({
      authenticated: true,
      userId: user.id,
      email: user.email,
      role: user.role,
      provider: user.provider,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("30d")
      .sign(secret);

    const forceSecureCookie = process.env.AUTH_COOKIE_SECURE === "true";
    const forwardedProtoHeader = request.headers.get("x-forwarded-proto") || "";
    const forwardedProto = forwardedProtoHeader.split(",")[0].trim().toLowerCase();
    const isHttpsRequest = forwardedProto === "https" || request.nextUrl?.protocol === "https:";
    const useSecureCookie = forceSecureCookie || isHttpsRequest;

    cookieStore.set("auth_token", token, {
      httpOnly: true,
      secure: useSecureCookie,
      sameSite: "lax",
      path: "/",
    });

    logAuditEvent({
      actorId: user.id,
      actorEmail: user.email,
      action: "AUTH_OAUTH_SUCCESS",
      resource: `provider:google`,
      result: "SUCCESS",
      metadata: { userId: user.id },
      ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    return NextResponse.redirect(new URL("/dashboard", request.url));
  } catch (err) {
    console.error("[GOOGLE_OAUTH] Callback error:", err);
    logAuditEvent({
      action: "AUTH_OAUTH_FAILURE",
      resource: "provider:google",
      result: "FAILURE",
      metadata: { error: err instanceof Error ? err.message : String(err) },
      ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
      severity: "WARNING",
    });
    return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
  }
}
