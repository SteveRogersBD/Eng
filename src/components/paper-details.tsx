"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useResource, request, formatDate, fileSize } from "@/lib/client";
import type { Paper } from "@/lib/types";
import { Icon } from "@/components/icons";

