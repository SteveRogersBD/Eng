import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty-state">
      <p className="eyebrow">Page not found</p>
      <h1>There’s no paper on this shelf.</h1>
      <p>This page may have moved, or the paper may have been removed.</p>
      <Link href="/library" className="button primary">
        Back to the library
      </Link>
    </div>
  );
}
