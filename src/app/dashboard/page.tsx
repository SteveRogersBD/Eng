import Link from "next/link";
import { pageUser } from "@/middleware/auth";
import { Library } from "@/components/library";
import { PageHeading } from "@/components/page-heading";
import { pageFilters } from "@/utils/search";
export const metadata = { title: "My research" };

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await pageUser();
  const params = await searchParams;
  return (
    <>
      <PageHeading
        label="Your contribution"
        title="My research"
        description="Keep your scholarship up to date. View, edit, and manage the papers you’ve shared."
        action={
          <Link href="/upload" className="button primary">
            Upload a paper
          </Link>
        }
      />
      {params.deleted === "true" && (
        <div className="notice success" role="status">
          Your paper was deleted. Its PDF is queued for removal.
        </div>
      )}
      <Library mode="mine" {...pageFilters(params)} />
    </>
  );
}
