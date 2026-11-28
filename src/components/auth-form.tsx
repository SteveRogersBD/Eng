"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { request } from "@/lib/client";

export function AuthForm({ register = false }: { register?: boolean }) {
  const [invitation, setInvitation] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  useEffect(() => {
    if (!register) return;
    const params = new URLSearchParams(window.location.hash.slice(1));
    // Read once, then remove invite credentials from browser history and the address bar.
    if (params.has("invitation")) {
      queueMicrotask(() => {
        setInvitation(params.get("invitation") ?? "");
        setEmail(params.get("email") ?? "");
      });
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [register]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const data = {
      email,
      password: String(form.get("password")),
      ...(register ? { name: String(form.get("name")), invitation } : {}),
    };
    try {
      await request(`/api/auth/${register ? "register" : "login"}`, {
        method: "POST",
        body: JSON.stringify(data),
      });
      router.push("/library");
      router.refresh();
    } catch (error) {
      setError((error as Error).message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="form-stack">
      {register && (
        <label>
          Full name
          <input name="name" autoComplete="name" required maxLength={100} />
        </label>
      )}
      <label>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          required
          minLength={register ? 12 : 1}
          maxLength={72}
          aria-describedby={register ? "password-help" : undefined}
        />
      </label>
      {register && (
        <>
          <p id="password-help" className="field-hint">
            At least 12 characters, up to 72 UTF-8 bytes. Use a unique password.
          </p>
          <label>
            Invitation code
            <input
              name="invitation"
              required
              value={invitation}
              onChange={(event) => setInvitation(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              minLength={64}
              maxLength={64}
            />
          </label>
          <p className="field-hint">
            Invitations are tied to your email address and expire after seven
            days.
          </p>
        </>
      )}
      {error && (
        <div className="notice error" role="alert">
          {error}
        </div>
      )}
      <button className="button primary full" disabled={busy}>
        {busy ? "Please wait…" : register ? "Create account" : "Sign in"}
      </button>
      <p className="form-note">
        {register ? (
          <>
            Already have an account? <Link href="/login">Sign in</Link>
          </>
        ) : (
          <>
            Have an invitation?{" "}
            <Link href="/register">Create your account</Link>
          </>
        )}
      </p>
    </form>
  );
}
