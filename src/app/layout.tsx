import type { Metadata } from "next";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { Logout } from "@/components/logout";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "English Research Repository | Truman State University", template: "%s | Truman English" },
  description: "A place for research and scholarly conversation in Truman State University’s English Department.",
  robots: { index: false, follow: false },
};
export const runtime = "nodejs";

