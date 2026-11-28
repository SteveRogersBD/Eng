export function pageFilters(
  params: Record<string, string | string[] | undefined>,
) {
  const q = typeof params.q === "string" ? params.q.slice(0, 200) : "";
  const page =
    typeof params.page === "string" && /^\d+$/.test(params.page)
      ? Math.max(1, Math.min(10000, Number(params.page)))
      : 1;
  const sort =
    typeof params.sort === "string" &&
    ["newest", "oldest", "title"].includes(params.sort)
      ? params.sort
      : "newest";
  return { q, page, sort };
}
