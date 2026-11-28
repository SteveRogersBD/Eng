import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icons";

export default async function Home() {
  if (await currentUser()) redirect("/library");
  return (
    <>
      <section className="welcome-hero">
        <div className="eyebrow">
          Truman State University · English Department
        </div>
        <h1>
          Scholarship begins
          <br />
          with a conversation.
        </h1>
        <p>
          A home for the ideas, inquiry, and research of our English community.
          Discover a new perspective. Share your own.
        </p>
        <div className="hero-actions">
          <Link className="button primary" href="/login">
            Sign in to explore
          </Link>
          <Link className="button secondary" href="/register">
            Accept an invitation
          </Link>
        </div>
        <span className="hero-caption">
          Literature · Rhetoric · Creative writing · Linguistics
        </span>
      </section>
      <section className="welcome-grid" aria-label="About the repository">
        <article>
          <Icon name="book" size={28} />
          <h2>Discover research</h2>
          <p>
            Explore papers by title, author, abstract, or keyword, and follow
            the questions that interest you.
          </p>
        </article>
        <article>
          <Icon name="file" size={28} />
          <h2>Read in context</h2>
          <p>
            Find an abstract, publication details, and the complete PDF together
            in one place.
          </p>
        </article>
        <article>
          <Icon name="upload" size={28} />
          <h2>Contribute your work</h2>
          <p>
            Share an approved paper with invited members and manage your
            research as it grows.
          </p>
        </article>
      </section>
      <div className="community-note">
        <h2>Built for our academic community.</h2>
        <p>
          This demo repository is open to invited students and faculty. Contact
          your department administrator for an invitation.
        </p>
      </div>
    </>
  );
}
