"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { request, useResource, fileSize } from "@/lib/client";
import type { Paper, PaperInput } from "@/lib/types";
import { Icon } from "@/components/icons";

export function PaperForm({ initial }: { initial?: Paper }) {
  const router = useRouter();
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const [phase, setPhase] = useState("");
  const [upload, setUpload] = useState<{ id: string; file: File }>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPhase("Checking your paper…");
    const form = new FormData(event.currentTarget);
    const paper: PaperInput = {
      title: String(form.get("title")).trim(),
      abstract: String(form.get("abstract")).trim(),
      authors: String(form.get("authors"))
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      keywords: String(form.get("keywords"))
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      publicationDate: String(form.get("publicationDate")),
    };
    try {
      if (initial) {
        await request(`/api/papers/${initial.id}`, {
          method: "PATCH",
          body: JSON.stringify(paper),
        });
        router.push(`/papers/${initial.id}?saved=true`);
        router.refresh();
        return;
      }
      if (!file || file.size < 1 || file.size > 20 * 1024 * 1024)
        throw new Error("Select a PDF up to 20 MB.");
      let uploadId = upload?.file === file ? upload.id : undefined;
      if (!uploadId) {
        setPhase("Preparing secure upload…");
        const hash = await crypto.subtle.digest(
          "SHA-256",
          await file.arrayBuffer(),
        );
        const sha256 = Array.from(new Uint8Array(hash))
          .map((value) => value.toString(16).padStart(2, "0"))
          .join("");
        const ticket = await request<{ uploadId: string; url: string }>(
          "/api/uploads",
          {
            method: "POST",
            body: JSON.stringify({
              size: file.size,
              sha256,
              contentType: "application/pdf",
            }),
          },
        );
        setPhase("Uploading PDF…");
        const sent = await fetch(ticket.url, {
          method: "PUT",
          body: file,
          credentials: "omit",
          headers: { "Content-Type": "application/pdf" },
        });
        if (!sent.ok)
          throw new Error(
            "The PDF could not be uploaded. Please try again or contact the administrator.",
          );
        uploadId = ticket.uploadId;
        setUpload({ id: uploadId, file });
      }
      setPhase("Verifying and publishing…");
      const result = await request<{ id: string }>("/api/uploads/complete", {
        method: "POST",
        body: JSON.stringify({ uploadId, paper }),
      });
      router.push(`/papers/${result.id}?published=true`);
      router.refresh();
    } catch (error) {
      setError((error as Error).message);
      setPhase("");
    }
  }
  return (
    <form onSubmit={submit} className="paper-form">
      <fieldset disabled={!!phase}>
        {!initial && (
          <section className="form-section">
            <div className="section-title">
              <Icon name="file" />
              <h2>Your document</h2>
            </div>
            <label className="file-drop">
              Select a research paper
              <input
                type="file"
                accept="application/pdf,.pdf"
                required
                onChange={(event) => {
                  setFile(event.target.files?.[0]);
                  setUpload(undefined);
                }}
              />
              <span className="field-hint">
                {file
                  ? `${file.name} · ${fileSize(file.size)}`
                  : "PDF format only · Up to 20 MB"}
              </span>
            </label>
            <p className="field-hint">
              Use synthetic or approved public demo content. Upload only work
              you have permission to share.
            </p>
          </section>
        )}
        <section className="form-section">
          <div className="section-title">
            <Icon name="book" />
            <h2>Paper details</h2>
          </div>
          <div className="form-stack">
            <label>
              Title
              <input
                name="title"
                required
                minLength={3}
                maxLength={240}
                defaultValue={initial?.title}
                placeholder="The full title of your research paper"
              />
            </label>
            <div className="form-columns">
              <label>
                Authors
                <textarea
                  name="authors"
                  required
                  rows={3}
                  maxLength={2020}
                  defaultValue={initial?.authors.join("\n")}
                  placeholder="One author per line"
                  aria-describedby="authors-help"
                />
                <span id="authors-help" className="field-hint">
                  One author per line, in publication order. Up to 20 authors.
                </span>
              </label>
              <label>
                Publication date
                <input
                  name="publicationDate"
                  type="date"
                  required
                  max={new Date().toISOString().slice(0, 10)}
                  defaultValue={initial?.publicationDate}
                />
                <span className="field-hint">
                  Use the date the work was completed or published.
                </span>
              </label>
            </div>
            <label>
              Abstract
              <textarea
                name="abstract"
                required
                minLength={20}
                maxLength={10000}
                rows={8}
                defaultValue={initial?.abstract}
                placeholder="Summarize the central question, approach, and findings."
              />
              <span className="field-hint">20–10,000 characters.</span>
            </label>
            <label>
              Keywords
              <input
                name="keywords"
                maxLength={915}
                defaultValue={initial?.keywords.join(", ")}
                placeholder="e.g. literature, rhetoric, cultural studies"
              />
              <span className="field-hint">
                Separate keywords with commas. Up to 15 keywords.
              </span>
            </label>
          </div>
        </section>
        {!initial && (
          <label className="checkbox-label">
            <input type="checkbox" required />I have permission to share this
            work with invited repository members.
          </label>
        )}
        {error && (
          <div className="notice error" role="alert">
            {error}{" "}
            {upload && (
              <button
                type="button"
                className="text-button"
                onClick={() => setUpload(undefined)}
              >
                Start a fresh upload
              </button>
            )}
          </div>
        )}
        <div className="form-actions">
          <Link
            href={initial ? `/papers/${initial.id}` : "/dashboard"}
            className="button secondary"
          >
            Cancel
          </Link>
          <button className="button primary" disabled={!!phase}>
            {phase || (initial ? "Save changes" : "Publish paper")}
          </button>
        </div>
        <p role="status" aria-live="polite" className="field-hint">
          {phase}
        </p>
      </fieldset>
    </form>
  );
}

export function EditPaper({
  id,
  userId,
  admin,
}: {
  id: string;
  userId: string;
  admin: boolean;
}) {
  const { data, error, reload } = useResource<Paper>(`/api/papers/${id}`);
  if (error)
    return (
      <div className="notice error" role="alert">
        {error}{" "}
        <button className="text-button" onClick={reload}>
          Try again
        </button>
      </div>
    );
  if (!data) return <p role="status">Loading paper…</p>;
  if (data.ownerId !== userId && !admin)
    return (
      <div className="notice error">
        You do not have permission to edit this paper.
      </div>
    );
  return <PaperForm initial={data} />;
}
