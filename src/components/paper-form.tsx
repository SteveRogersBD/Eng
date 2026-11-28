"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { request, useResource, fileSize } from "@/lib/client";
import type { Paper, PaperInput } from "@/lib/types";
import { Icon } from "@/components/icons";

