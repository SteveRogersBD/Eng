import { notFound } from "next/navigation";
import { pageUser } from "@/middleware/auth";
import { uuid } from "@/validators";
import { PaperDetails } from "@/components/paper-details";
export const metadata = { title: "Paper details" };

