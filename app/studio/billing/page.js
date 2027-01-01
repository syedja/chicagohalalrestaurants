"use client";

// Shown when a logged-in account doesn't have Studio access yet.
// Dec 31, 2026: the Studio comes with a Featured Listing. The old $149/$249
// Studio plans are no longer offered here.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { checkAuth } from "../../../lib/studio/authClient";
import {
  STRIPE_FEATURED_URL,
  STRIPE_FEATURED_MONTHLY_URL,
  PRICE_FEATURED,
  PRICE_FEATURED_MONTHLY,
} from "../../../lib/siteConfig";

export default function BillingPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [accessCode, setAccessCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    checkAuth().then((user) => {
      if (!user) router.replace("/studio/login");
      else setReady(true);
    });
  }, [router]);

  async function activate(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/studio/auth/activate", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ accessCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't turn on your Studio.");
      router.push("/studio/onboarding");
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!ready) return null;

  return (
    <div style={{ maxWidth: 520, margin: "48px auto" }}>
      <div className="studio-eyebrow">Marketing Studio</div>
      <h1 className="studio-page-title">The Studio comes with Featured Listings</h1>
      <p className="studio-page-sub">
        Featured customer? Enter the access code from your welcome message to turn on
        your Studio.
      </p>

      <form className="studio-card" onSubmit={activate} style={{ marginBottom: 20 }}>
        <div className="studio-field">
          <label className="studio-label">
            Access code
            <input
              className="studio-input"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              autoComplete="off"
              required
            />
          </label>
        </div>
        {error ? <div className="studio-alert">{error}</div> : null}
        <button type="submit" className="studio-btn primary" disabled={busy} style={{ width: "100%" }}>
          {busy ? "Checking…" : "Turn on my Studio"}
        </button>
      </form>

      <div className="studio-card">
        <strong style={{ fontSize: 17 }}>Not Featured yet?</strong>
        <p style={{ margin: "6px 0 14px" }}>
          Featured is {PRICE_FEATURED} or {PRICE_FEATURED_MONTHLY}. It includes the
          Marketing Studio, highlighted placement and your own restaurant page. We send
          your access code after you sign up.
        </p>
        <div className="studio-row" style={{ gap: 10, flexWrap: "wrap" }}>
          <a href={STRIPE_FEATURED_URL} target="_blank" rel="noopener noreferrer" className="studio-btn primary">
            Get Featured: pay yearly
          </a>
          <a href={STRIPE_FEATURED_MONTHLY_URL} target="_blank" rel="noopener noreferrer" className="studio-btn ghost">
            Pay {PRICE_FEATURED_MONTHLY.replace("/mo", "")} monthly
          </a>
        </div>
        <p className="studio-kicker" style={{ marginTop: 12 }}>
          <Link href="/advertise">See everything in Featured</Link>
        </p>
      </div>
    </div>
  );
}
