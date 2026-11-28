"use client";
import { useEffect, useState } from "react";

export async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { ...options, cache: "no-store", credentials: "same-origin", headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers } });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message ?? "The request failed. Please try again.");
  return result.data as T;
}

