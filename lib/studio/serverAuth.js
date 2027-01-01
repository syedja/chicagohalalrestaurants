import { timingSafeEqual } from "crypto";
import { query, ensureSchema } from "./db";

// Optional access gate for Studio API routes.
// Set STUDIO_ACCESS_CODE in your environment to require a code (recommended —
// it stops strangers from running up your AI bill). Leave it unset to allow
// open access during local development.

export function checkAccess(request) {
  const required = process.env.STUDIO_ACCESS_CODE;
  if (!required) return true;
  const supplied = request.headers.get("x-studio-code") || "";
  return supplied === required;
}

export function unauthorized() {
  return Response.json(
    { ok: false, error: "An access code is required. Enter the code from your Featured Listing welcome message." },
    { status: 401 }
  );
}

// Studio sign-up code (Dec 31, 2026). Only Featured customers get the code,
// so strangers can't open an account and use the AI. If STUDIO_SIGNUP_CODE is
// not set, sign-up is closed (fail safe). Existing accounts log in as normal.

export function signupCodeOk(code) {
  const required = process.env.STUDIO_SIGNUP_CODE || "";
  if (!required) return false;
  const a = Buffer.from(String(code || "").trim());
  const b = Buffer.from(required);
  return a.length === b.length && timingSafeEqual(a, b);
}

// True when the account may use the AI (active or trialing), same rule as
// /api/studio/billing/status. Used by the AI routes so a bare login is not enough.
export async function hasStudioAccess(userId) {
  await ensureSchema();
  const r = await query("SELECT subscription_status FROM studio_users WHERE id = $1", [userId]);
  const st = r.rows[0]?.subscription_status;
  return st === "active" || st === "trialing";
}

export function noStudioAccess() {
  return Response.json(
    { ok: false, error: "Your Studio access isn't active. It comes with a Featured Listing." },
    { status: 403 }
  );
}
