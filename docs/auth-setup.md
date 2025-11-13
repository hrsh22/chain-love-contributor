## NextAuth GitHub Integration Plan

### OAuth App Requirements
- Create a GitHub OAuth app with callback URL `https://<host>/api/auth/callback/github` (dev: `http://localhost:3000/api/auth/callback/github`).
- Configure client ID/secret and expose them via environment variables:
  - `GITHUB_CLIENT_ID`
  - `GITHUB_CLIENT_SECRET`
- Request scopes: `read:user`, `user:email`, `repo` (required for fork, branch, commit, PR).
- Store encrypted session secret in `NEXTAUTH_SECRET` (generate with `openssl rand -base64 32`).

### NextAuth Configuration (App Router)
- Create `app/api/auth/[...nextauth]/route.ts` exporting `GET`/`POST` handlers from `NextAuth(authOptions)`.
- Use `next-auth/providers/github` with scopes above and `allowDangerousEmailAccountLinking: false` to retain safety defaults.
- Include callbacks:
  - `jwt`: attach access token (`token.accessToken = account?.access_token`), token expiration, and username.
  - `session`: expose `session.user`, `session.accessToken`, `session.tokenExpiresAt` for API consumers.
  - Optional `redirect` to keep users within app domain.
- Persist session via JWT strategy (default in App Router); set `maxAge` to align with GitHub token expiry (60 min) and refresh via `refreshToken` logic if needed (GitHub’s OAuth token doesn’t support refresh; re-initiate sign-in when expired).

### Secure Token Handling
- Access GitHub REST API server-side using short-lived access token from session.
- Create helper in `lib/github-client.ts` that instantiates Octokit with user token and wraps API calls (branch creation, commits, PR).
- Ensure any client-side requests to GitHub go through Next.js route handlers (no token exposure in browser).

### Session Surfacing in UI
- Wrap root layout with `SessionProvider` via `NextAuthProvider` component under `providers/`.
- Provide hooks (`useSession`) for UI to show login state, display avatar, and guard form routes (`middleware.ts` redirect unauthenticated users to landing page).

### Environment & Deployment Notes
- Document env vars in `.env.example`.
- For Vercel deploy, add OAuth callback `https://<vercel-domain>/api/auth/callback/github` and update GitHub app settings accordingly.



