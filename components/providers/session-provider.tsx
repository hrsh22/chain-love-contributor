"use client";

import { SessionProvider } from "next-auth/react";
import type { SessionProviderProps } from "next-auth/react";

type Props = SessionProviderProps;

export function AuthProvider({ children, ...props }: Props) {
  return <SessionProvider {...props}>{children}</SessionProvider>;
}

