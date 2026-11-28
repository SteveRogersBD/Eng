import { pageUser } from "@/middleware/auth";
import { PaperForm } from "@/components/paper-form";
import { PageHeading } from "@/components/page-heading";
export const metadata = { title: "Upload a paper" };

export default async function UploadPage() {
  await pageUser();
  return (
    <div className="narrow-page">
      <PageHeading
        label="Contribute to the collection"
        title="Share your research"
        description="Upload your PDF and add the details that will help others discover your work."
      />
      <PaperForm />
    </div>
  );
}
