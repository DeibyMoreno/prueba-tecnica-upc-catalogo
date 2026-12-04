"use client";

import type { ReactNode } from "react";

import { useSession } from "@/components/session/session-provider";

export function useCanWrite(): boolean {
  const { user } = useSession();
  return user?.role === "admin";
}

export interface CanWriteProps {
  children?: ReactNode;
  fallback?: ReactNode;
}

export function CanWrite({ children = null, fallback = null }: CanWriteProps) {
  if (useCanWrite()) {
    return <>{children}</>;
  }
  return <>{fallback}</>;
}
