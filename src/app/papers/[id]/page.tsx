import { notFound } from "next/navigation";
import { pageUser } from "@/middleware/auth";
import { uuid } from "@/validators";
import { PaperDetails } from "@/components/paper-details";
export const metadata = { title: "Paper details" };

export default async function PaperPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const user = await pageUser();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const query = await searchParams;
  return (
    <PaperDetails
      id={id}
      userId={user.id}
      admin={user.role === "ADMIN"}
      notice={
        query.saved === "true"
          ? "Paper details saved."
          : query.published === "true"
            ? "Your paper has been published to the invited collection."
            : undefined
      }
    />
  );
}
