import { notFound } from "next/navigation";
import { pageUser } from "@/middleware/auth";
import { uuid } from "@/validators";
import { EditPaper } from "@/components/paper-form";
import { PageHeading } from "@/components/page-heading";
export const metadata = { title: "Edit paper" };

