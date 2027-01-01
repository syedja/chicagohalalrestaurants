// POST /api/studio/auth/activate  { accessCode }
// Lets a logged-in account turn on Studio access with the Featured access code
// (for accounts created before sign-up codes existed). Dec 31, 2026.
import { query, ensureSchema } from "../../../../../lib/studio/db";
import { getSessionFromRequest } from "../../../../../lib/studio/session";
import { signupCodeOk } from "../../../../../lib/studio/serverAuth";

export async function POST(request) {
  const session = getSessionFromRequest(request);
  if (!session) {
    return Response.json({ ok: false, error: "Please log in again." }, { status: 401 });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }
  if (!signupCodeOk(body?.accessCode)) {
    return Response.json(
      { ok: false, error: "That access code isn't right. It comes with your Featured Listing welcome message." },
      { status: 403 }
    );
  }
  try {
    await ensureSchema();
    await query(
      "UPDATE studio_users SET plan = 'featured', subscription_status = 'active' WHERE id = $1",
      [session.id]
    );
    return Response.json({ ok: true });
  } catch (err) {
    console.error("Activate error:", err);
    return Response.json({ ok: false, error: "Something went wrong. Try again." }, { status: 500 });
  }
}
