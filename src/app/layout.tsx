import type { Metadata } from "next";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { Logout } from "@/components/logout";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "English Research Repository | Truman State University",
    template: "%s | Truman English",
  },
  description:
    "A place for research and scholarly conversation in Truman State University’s English Department.",
  robots: { index: false, follow: false },
};
export const runtime = "nodejs";

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <div className="university-bar">
          <div className="site-container">
            <span>TRUMAN STATE UNIVERSITY</span>
            <span>School of Arts &amp; Letters</span>
          </div>
        </div>
        <header className="site-header">
          <div className="site-container header-inner">
            <Link href={user ? "/library" : "/"} className="brand">
              <span className="brand-title">English Department</span>
              <span className="brand-subtitle">Research Repository</span>
            </Link>
            <nav aria-label="Main navigation">
              <Link href="/library">Research library</Link>
              {user ? (
                <>
                  <Link href="/dashboard">My research</Link>
                  {user.role === "ADMIN" && (
                    <Link href="/admin">Administration</Link>
                  )}
                  <Link className="button primary nav-upload" href="/upload">
                    Upload paper
                  </Link>
                  <Logout />
                </>
              ) : (
                <Link className="button primary" href="/login">
                  Sign in
                </Link>
              )}
            </nav>
          </div>
        </header>
        <main id="main-content" className="site-container main-content">
          {children}
        </main>
        <footer className="site-footer">
          <div className="site-container footer-inner">
            <div>
              <strong>Truman State University</strong>
              <p>English Department · Research Repository</p>
            </div>
            <p>
              A space for scholarship. A community of ideas.
              <br />
              <span className="field-hint">
                Invited demo access · Kirksville, Missouri
              </span>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
