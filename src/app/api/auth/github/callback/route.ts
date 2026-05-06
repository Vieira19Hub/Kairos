import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SignJWT } from "jose";
import { findOrCreateUser } from "@/lib/db/adminUsers";
import { logAuditEvent } from "@/lib/audit/auditLog";

const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID;
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET;
const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:20128";
const JWT_SECRET = process.env.JWT_SECRET;

interface GitHubTokenResponse {
  access_token?: string;
  token_type?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

interface GitHubUser {
  id?: number;
  login?: string;
  name?: string;
  email?: string;
  avatar_url?: string;
}

interface GitHubEmail {
  email?: string;
  primary?: boolean;
  verified?: boolean;
}

async function getGitHubTokens(code: string): Promise<GitHubTokenResponse> {
  const redirectUri = `${APP_URL}/api/auth/github/callback`;

  const params = new URLSearchParams();
  params.set("client_id", GITHUB_CLIENT_ID || "");
  params.set("client_secret", GITHUB_CLIENT_SECRET || "");
  params.set("code", code);

  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  return response.json();
}

async function getGitHubUser(accessToken: string): Promise<GitHubUser> {
  const response = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github.v3+json",
    },
  });

  return response.json();
}

async function getGitHubEmails(accessToken: string): Promise<GitHubEmail[]> {
  const response = await fetch("https://api.github.com/user/emails", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/vnd.github.v3+json",
    },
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
    const tokenData = await getGitHubTokens(code);
    if (!tokenData.access_token) {
      console.error("[GITHUB_OAUTH] Failed to get tokens:", tokenData);
      return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
    }

    const userInfo = await getGitHubUser(tokenData.access_token);

    // Get email - might be private, need to fetch from emails endpoint
    let email = userInfo.email;
    if (!email) {
      const emails = await getGitHubEmails(tokenData.access_token);
      const primaryEmail = emails.find((e) => e.primary && e.verified);
      email = primaryEmail?.email || emails[0]?.email;
    }

    if (!email) {
      return NextResponse.redirect(new URL("/login?error=no_email", request.url));
    }

    const user = await findOrCreateUser({
      email,
      name: userInfo.name || userInfo.login,
      avatar_url: userInfo.avatar_url,
      provider: "github",
      provider_id: String(userInfo.id || ""),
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
      resource: "provider:github",
      result: "SUCCESS",
      metadata: { userId: user.id },
      ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    return NextResponse.redirect(new URL("/dashboard", request.url));
  } catch (err) {
    console.error("[GITHUB_OAUTH] Callback error:", err);
    logAuditEvent({
      action: "AUTH_OAUTH_FAILURE",
      resource: "provider:github",
      result: "FAILURE",
      metadata: { error: err instanceof Error ? err.message : String(err) },
      ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
      severity: "WARNING",
    });
    return NextResponse.redirect(new URL("/login?error=oauth_failed", request.url));
  }
}
