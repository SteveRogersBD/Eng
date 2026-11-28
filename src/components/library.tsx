"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent } from "react";
import { useResource, formatDate, fileSize } from "@/lib/client";
import type { PaperPage } from "@/lib/types";
import { Icon } from "@/components/icons";

