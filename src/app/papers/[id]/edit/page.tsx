import { notFound } from "next/navigation";
import { pageUser } from "@/middleware/auth";
import { uuid } from "@/validators";
import { EditPaper } from "@/components/paper-form";
import { PageHeading } from "@/components/page-heading";
export const metadata = { title: "Edit paper" };

export default async function EditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await pageUser();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  return (
    <div className="narrow-page">
      <PageHeading
        label="Manage your research"
        title="Edit paper details"
        description="Update the metadata for this paper. The published PDF stays attached to the record."
      />
      <EditPaper id={id} userId={user.id} admin={user.role === "ADMIN"} />
    </div>
  );
}
