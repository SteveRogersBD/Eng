import { pageUser } from "@/middleware/auth";
import { Library } from "@/components/library";
import { PageHeading } from "@/components/page-heading";
import { pageFilters } from "@/utils/search";
export const metadata = { title: "Research library" };

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await pageUser();
  return (
    <>
      <PageHeading
        label="Ideas worth exploring"
        title="Research library"
        description="Discover the questions, perspectives, and scholarship of our English community."
      />
      <Library {...pageFilters(await searchParams)} />
    </>
  );
}
