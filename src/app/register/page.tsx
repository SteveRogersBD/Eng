import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";
export const metadata: Metadata = { title: "Accept invitation" };

export default async function RegisterPage() {
  if (await currentUser()) redirect("/library");
  return (
    <div className="auth-layout">
      <section className="auth-intro">
        <div className="eyebrow">You’re invited</div>
        <h1>
          A place for
          <br />
          your perspective.
        </h1>
        <p>
          Create your account to read and contribute to our department’s
          research collection.
        </p>
        <div className="community-note">
          <h2>Have an invitation?</h2>
          <p>
            Use the email address and code provided by your administrator. A
            Truman email address is not required for this demo.
          </p>
        </div>
      </section>
      <section className="auth-card">
        <h2>Create your account</h2>
        <p className="muted">Join the invited research community.</p>
        <AuthForm register />
      </section>
    </div>
  );
}
