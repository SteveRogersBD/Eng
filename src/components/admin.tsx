"use client";
import { useState, type FormEvent } from "react";
import { request, useResource, formatDate } from "@/lib/client";
import type { User } from "@/lib/types";

export function InviteForm() {
  const [result, setResult] = useState<{ email: string; url: string }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setResult(undefined);
    const email = String(new FormData(event.currentTarget).get("email"));
    try { setResult(await request("/api/admin/invitations", { method: "POST", body: JSON.stringify({ email }) })); }
    catch (error) { setError((error as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="admin-card"><h2>Invite a colleague</h2><p>Registration is by invitation. Share the generated link privately with its intended recipient; it expires in seven days.</p><form onSubmit={submit} className="invite-form"><label>Email address<input name="email" type="email" required autoComplete="off"/></label><button className="button primary" disabled={busy}>{busy ? "Creating…" : "Create invitation"}</button></form>{error && <div className="notice error" role="alert">{error}</div>}{result && <div className="notice success" role="status"><label>Invitation for {result.email}<textarea readOnly value={result.url} rows={3} onFocus={(event) => event.target.select()}/></label><span className="field-hint">Copy this link and share it through your approved channel.</span></div>}</section>;
}

