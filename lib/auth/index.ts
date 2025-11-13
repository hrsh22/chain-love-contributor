import NextAuth, { type NextAuthConfig } from "next-auth";
import type { Session } from "next-auth";
import GitHub from "next-auth/providers/github";

const getEnvOrWarn = (key: string) => {
  const value = process.env[key];
  if (!value) {
    console.warn(
      `[auth] Environment variable "${key}" is not set. GitHub OAuth will fail until it is provided.`,
    );
  }
  return value ?? "";
};

const githubClientId = getEnvOrWarn("GITHUB_CLIENT_ID");
const githubClientSecret = getEnvOrWarn("GITHUB_CLIENT_SECRET");
const nextAuthSecret = getEnvOrWarn("NEXTAUTH_SECRET");

export const GITHUB_SCOPES = ["read:user", "user:email", "repo"];

const config: NextAuthConfig = {
  secret: nextAuthSecret,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60, // 1 hour
  },
  providers: [
    GitHub({
      clientId: githubClientId,
      clientSecret: githubClientSecret,
      authorization: {
        params: {
          scope: GITHUB_SCOPES.join(" "),
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile }) {
      if (account?.access_token) {
        token.accessToken = account.access_token;
        token.tokenType = account.token_type ?? "bearer";
        token.accessTokenIssuedAt = Date.now();
        token.accessTokenExpires = account.expires_at
          ? account.expires_at * 1000
          : undefined;
      }

      if (profile && "login" in profile && typeof profile.login === "string") {
        token.githubLogin = profile.login;
      }

      return token;
    },
    async session({ session, token }) {
      const enrichedSession = session as Session & {
        githubLogin?: string;
        accessToken?: string;
        tokenExpiresAt?: number;
      };

      if (typeof token.githubLogin === "string") {
        enrichedSession.githubLogin = token.githubLogin;
      }

      if (typeof token.accessToken === "string") {
        enrichedSession.accessToken = token.accessToken;
      }

      if (
        typeof token.accessTokenExpires === "number" ||
        token.accessTokenExpires === undefined
      ) {
        enrichedSession.tokenExpiresAt = token.accessTokenExpires;
      }

      return enrichedSession;
    },
  },
};

export const { auth, handlers, signIn, signOut } = NextAuth(config);
export type { NextAuthConfig };
export { config as authConfig };

