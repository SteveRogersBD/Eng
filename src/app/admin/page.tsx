import { redirect } from "next/navigation";
import { pageUser } from "@/middleware/auth";
import { PageHeading } from "@/components/page-heading";
import { InviteForm, UserManagement } from "@/components/admin";
import { Library } from "@/components/library";
import { pageFilters } from "@/utils/search";
export const metadata = { title: "Administration" };

