import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session extends DefaultSession {
    accessToken?: string;
    tokenExpiresAt?: number;
    githubLogin?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string;
    tokenType?: string;
    accessTokenIssuedAt?: number;
    accessTokenExpires?: number;
    githubLogin?: string;
  }
}


