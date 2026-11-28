"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent } from "react";
import { useResource, formatDate, fileSize } from "@/lib/client";
import type { PaperPage } from "@/lib/types";
import { Icon } from "@/components/icons";

export function Library({
  q = "",
  page = 1,
  sort = "newest",
  mode = "library",
}: {
  q?: string;
  page?: number;
  sort?: string;
  mode?: "library" | "mine" | "admin";
}) {
  const router = useRouter();
  const params = new URLSearchParams({
    q,
    page: String(page),
    sort,
    mine: String(mode === "mine"),
  });
  const { data, error, reload } = useResource<PaperPage>(
    `/api/papers?${params}`,
  );
  const base =
    mode === "mine" ? "/dashboard" : mode === "admin" ? "/admin" : "/library";
  function navigate(values: { q?: string; page?: number; sort?: string }) {
    router.push(
      `${base}?${new URLSearchParams({ q, sort, page: "1", ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value)])) })}`,
    );
  }
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    navigate({
      q: String(new FormData(event.currentTarget).get("q") ?? ""),
      page: 1,
    });
  }
  return (
    <div className={mode === "library" ? "library-layout" : ""}>
      {mode === "library" && (
        <aside className="library-sidebar">
          <p className="eyebrow">The collection</p>
          <Link href="/library" className={`side-link ${!q ? "selected" : ""}`}>
            <Icon name="book" />
            All research
          </Link>
          <div className="sidebar-rule" />
          <p className="eyebrow">Explore a subject</p>
          {[
            "Literature",
            "Rhetoric",
            "Creative writing",
            "Linguistics",
            "Cultural studies",
          ].map((subject) => (
            <button
              key={subject}
              onClick={() => navigate({ q: subject })}
              className={`subject-link ${q === subject ? "selected" : ""}`}
            >
              {subject}
            </button>
          ))}
          <div className="sidebar-note">
            <Icon name="upload" />
            <h3>Add your voice.</h3>
            <p>Share your research with the department’s academic community.</p>
            <Link href="/upload">Submit a paper</Link>
          </div>
        </aside>
      )}
      <section aria-label="Research papers" className="results-section">
        <form className="search-form" onSubmit={search}>
          <label className="sr-only" htmlFor="paper-search">
            Search title, author, abstract, or keywords
          </label>
          <Icon name="search" />
          <input
            key={q}
            id="paper-search"
            name="q"
            defaultValue={q}
            maxLength={200}
            placeholder="Search by title, author, or keyword…"
          />
          <button className="button primary">Search</button>
        </form>
        <div className="results-toolbar">
          <p aria-live="polite">
            {data ? (
              <>
                <strong>{data.total}</strong>{" "}
                {data.total === 1 ? "paper" : "papers"}
                {q && (
                  <>
                    {" "}
                    matching <strong>“{q}”</strong>{" "}
                    <button
                      className="text-button"
                      onClick={() => navigate({ q: "" })}
                    >
                      Clear
                    </button>
                  </>
                )}
              </>
            ) : error ? (
              "Research papers"
            ) : (
              "Finding research…"
            )}
          </p>
          <label className="sort-label">
            Sort by
            <select
              aria-label="Sort papers"
              value={sort}
              onChange={(event) => navigate({ sort: event.target.value })}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
        </div>
        {error && (
          <div className="notice error" role="alert">
            {error}{" "}
            <button className="text-button" onClick={reload}>
              Try again
            </button>
          </div>
        )}
        {!data && !error && (
          <div className="loading-block" role="status">
            Loading the collection…
          </div>
        )}
        {data && data.papers.length === 0 && (
          <div className="empty-state">
            <Icon name="book" size={36} />
            <h2>
              {q
                ? "No papers found"
                : mode === "mine"
                  ? "Your research starts here"
                  : "The collection is ready for research"}
            </h2>
            <p>
              {q
                ? "Try a different title, author, or keyword."
                : "Upload a PDF to share research with this invited community."}
            </p>
            {q ? (
              <button
                className="button secondary"
                onClick={() => navigate({ q: "", page: 1 })}
              >
                Browse all papers
              </button>
            ) : (
              <Link href="/upload" className="button primary">
                Upload a paper
              </Link>
            )}
          </div>
        )}
        <div className="paper-list">
          {data?.papers.map((paper) => (
            <article className="paper-card" key={paper.id}>
              <div className="paper-type">
                <span className="pdf-icon">
                  <Icon name="file" size={24} />
                </span>
                <span>
                  RESEARCH PAPER <span className="metadata-dot">·</span> PDF
                </span>
              </div>
              <h2>
                <Link href={`/papers/${paper.id}`}>{paper.title}</Link>
              </h2>
              <p className="authors">{paper.authors.join(" · ")}</p>
              <p className="abstract-preview">{paper.abstract}</p>
              <div className="paper-bottom">
                <div className="tags">
                  {paper.keywords.slice(0, 4).map((keyword) => (
                    <button
                      key={keyword}
                      className="tag"
                      onClick={() => navigate({ q: keyword })}
                    >
                      {keyword}
                    </button>
                  ))}
                </div>
                <span className="paper-date">
                  {formatDate(paper.publicationDate)}{" "}
                  <span aria-hidden="true">·</span> {fileSize(paper.fileSize)}
                </span>
              </div>
              {mode !== "library" && (
                <div className="manage-links">
                  <Link href={`/papers/${paper.id}`}>View paper</Link>
                  <Link href={`/papers/${paper.id}/edit`}>Edit paper</Link>
                </div>
              )}
            </article>
          ))}
        </div>
        {data && data.total > 0 && (
          <nav className="pagination" aria-label="Results pages">
            <span>
              Page {page} of{" "}
              {Math.max(1, Math.ceil(data.total / data.pageSize))}
            </span>
            <div>
              <button
                className="button secondary"
                disabled={page <= 1}
                onClick={() => navigate({ page: page - 1 })}
              >
                Previous
              </button>
              <button
                className="button secondary"
                disabled={page * data.pageSize >= data.total}
                onClick={() => navigate({ page: page + 1 })}
              >
                Next
              </button>
            </div>
          </nav>
        )}
      </section>
    </div>
  );
}
