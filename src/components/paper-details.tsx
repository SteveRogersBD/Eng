"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useResource, request, formatDate, fileSize } from "@/lib/client";
import type { Paper } from "@/lib/types";
import { Icon } from "@/components/icons";

export function PdfReader({ id }: { id: string }) {
  const { data, error, reload } = useResource<{ url: string }>(`/api/papers/${id}/file`);
  return <section className="reader" aria-label="PDF reader"><div className="reader-heading"><h2>Read the paper</h2><button className="text-button" onClick={reload}>Refresh access</button></div><p className="field-hint">If the embedded reader is unavailable, use Download PDF. Refresh access if the document’s secure link expires.</p>{error ? <div className="notice error" role="alert">{error}</div> : data ? <iframe title="Research paper PDF" src={data.url} referrerPolicy="no-referrer"/> : <p role="status">Opening secure PDF…</p>}</section>;
}

