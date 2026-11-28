import { redirect } from "next/navigation";
import { pageUser } from "@/middleware/auth";
import { PageHeading } from "@/components/page-heading";
import { InviteForm, UserManagement } from "@/components/admin";
import { Library } from "@/components/library";
import { pageFilters } from "@/utils/search";
export const metadata = { title: "Administration" };

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await pageUser();
  if (user.role !== "ADMIN") redirect("/dashboard");
  return (
    <>
      <PageHeading
        label="Repository administration"
        title="Care for the collection"
        description="Invite members, manage accounts, and maintain the department’s shared research."
      />
      <InviteForm />
      <UserManagement />
      <section className="admin-paper-section">
        <h2>Manage all papers</h2>
        <p className="muted">
          Open any paper to edit its details or remove it from the collection.
        </p>
        <Library mode="admin" {...pageFilters(await searchParams)} />
      </section>
    </>
  );
}
