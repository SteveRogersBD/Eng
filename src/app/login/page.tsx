import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";
export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/library");
  return (
    <div className="auth-layout">
      <section className="auth-intro">
        <div className="eyebrow">A community of inquiry</div>
        <h1>
          Welcome to
          <br />
          the conversation.
        </h1>
        <p>
          Sign in to discover and share research from the English Department.
        </p>
        <blockquote>
          Good scholarship opens a door to the next question.
        </blockquote>
      </section>
      <section className="auth-card">
        <h2>Sign in</h2>
        <p className="muted">Use your invited repository account.</p>
        <AuthForm />
      </section>
    </div>
  );
}
