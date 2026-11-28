"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useResource, request, formatDate, fileSize } from "@/lib/client";
import type { Paper } from "@/lib/types";
import { Icon } from "@/components/icons";

export function PdfReader({ id }: { id: string }) {
  const { data, error, reload } = useResource<{ url: string }>(
    `/api/papers/${id}/file`,
  );
  return (
    <section className="reader" aria-label="PDF reader">
      <div className="reader-heading">
        <h2>Read the paper</h2>
        <button className="text-button" onClick={reload}>
          Refresh access
        </button>
      </div>
      <p className="field-hint">
        If the embedded reader is unavailable, use Download PDF. Refresh access
        if the document’s secure link expires.
      </p>
      {error ? (
        <div className="notice error" role="alert">
          {error}
        </div>
      ) : data ? (
        <iframe
          title="Research paper PDF"
          src={data.url}
          referrerPolicy="no-referrer"
        />
      ) : (
        <p role="status">Opening secure PDF…</p>
      )}
    </section>
  );
}

export function PaperDetails({
  id,
  userId,
  admin,
  notice,
}: {
  id: string;
  userId: string;
  admin: boolean;
  notice?: string;
}) {
  const {
    data: paper,
    error,
    reload,
  } = useResource<Paper>(`/api/papers/${id}`);
  const [reader, setReader] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState("");
  const router = useRouter();
  async function download() {
    setBusy("download");
    setActionError("");
    try {
      const result = await request<{ url: string }>(
        `/api/papers/${id}/file?download=true`,
      );
      window.location.assign(result.url);
    } catch (error) {
      setActionError((error as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function remove() {
    setBusy("delete");
    setActionError("");
    try {
      await request(`/api/papers/${id}`, { method: "DELETE" });
      router.push("/dashboard?deleted=true");
      router.refresh();
    } catch (error) {
      setActionError((error as Error).message);
      setBusy("");
    }
  }
  if (error)
    return (
      <div className="notice error" role="alert">
        {error}{" "}
        <button className="text-button" onClick={reload}>
          Try again
        </button>{" "}
        <Link href="/library">Back to library</Link>
      </div>
    );
  if (!paper)
    return (
      <div className="loading-block" role="status">
        Loading paper details…
      </div>
    );
  const canManage = paper.ownerId === userId || admin;
  return (
    <>
      {notice && (
        <div role="status" className="notice success">
          {notice}
        </div>
      )}
      <Link href="/library" className="back-link">
        Research library
      </Link>
      <div className="detail-layout">
        <article className="paper-detail">
          <div className="eyebrow">English Department · Research paper</div>
          <h1>{paper.title}</h1>
          <p className="detail-authors">{paper.authors.join(" · ")}</p>
          <div className="detail-meta">
            <span>{formatDate(paper.publicationDate)}</span>
            <span>PDF · {fileSize(paper.fileSize)}</span>
          </div>
          <div className="detail-rule" />
          <h2>Abstract</h2>
          <p className="full-abstract">{paper.abstract}</p>
          <h2>Keywords</h2>
          <div className="tags">
            {paper.keywords.length ? (
              paper.keywords.map((keyword) => (
                <Link
                  className="tag"
                  key={keyword}
                  href={`/library?q=${encodeURIComponent(keyword)}`}
                >
                  {keyword}
                </Link>
              ))
            ) : (
              <p className="muted">No keywords provided.</p>
            )}
          </div>
        </article>
        <aside className="access-panel">
          <span className="pdf-icon large">
            <Icon name="file" size={36} />
          </span>
          <h2>Full paper</h2>
          <p>Available to invited members of the repository.</p>
          <button
            className="button primary full"
            onClick={() => setReader((value) => !value)}
          >
            {reader ? "Close reader" : "Read online"}
          </button>
          <button
            className="button secondary full"
            onClick={download}
            disabled={!!busy}
          >
            <Icon name="download" />
            {busy === "download" ? "Preparing…" : "Download PDF"}
          </button>
          <div className="detail-rule" />
          <p className="field-hint">
            Submitted by {paper.ownerName}
            <br />
            {formatDate(paper.createdAt)}
          </p>
          {canManage && (
            <div className="owner-controls">
              <Link
                className="button secondary full"
                href={`/papers/${id}/edit`}
              >
                Edit details
              </Link>
              <button
                className="text-button danger"
                onClick={() => setConfirmDelete(true)}
              >
                Delete paper
              </button>
              {confirmDelete && (
                <div className="delete-confirm">
                  <p>
                    Delete this paper permanently? Its metadata and PDF will be
                    removed.
                  </p>
                  <button
                    className="button danger-button"
                    onClick={remove}
                    disabled={!!busy}
                  >
                    {busy === "delete" ? "Deleting…" : "Confirm deletion"}
                  </button>
                  <button
                    className="text-button"
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )}
          {actionError && (
            <div className="notice error" role="alert">
              {actionError}
            </div>
          )}
        </aside>
      </div>
      {reader && <PdfReader id={id} />}
    </>
  );
}
