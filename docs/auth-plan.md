# GitHub OAuth & NextAuth Plan

## Dependencies
- Add `next-auth@5` (App Router-ready) and `@auth/core`. For type support include `@types/next-auth` once v5 types stabilise.
- Use `@octokit/rest` for downstream GitHub API calls; share a helper that instantiates Octokit with the session token.

## Environment Variables
| Variable | Purpose |
| --- | --- |
| `GITHUB_CLIENT_ID` | OAuth app client ID |
| `GITHUB_CLIENT_SECRET` | OAuth app client secret |
| `NEXTAUTH_SECRET` | Session encryption/signing secret |
| `NEXTAUTH_URL` | Canonical base URL (e.g., `http://localhost:3000`) |

Document creation steps in README (GitHub OAuth App → Authorization callback `http://localhost:3000/api/auth/callback/github`).

## NextAuth Route (App Router)
- Create `app/api/auth/[...nextauth]/route.ts`.
- Configure GitHub provider with scopes: `["read:user","user:email","public_repo","workflow"]`. `public_repo` covers repo + PR operations for public repos; include `workflow` to allow branch creation via API (GitHub requires it for some write ops).
- Set `authorization.params.prompt = "consent"` to ensure token refresh on scope changes.

### Callbacks
- `jwt`: persist `token.accessToken = account.access_token` on sign-in; refresh if new.
- `session`: expose `session.user`, `session.githubAccessToken`, and `session.scopes`.
- Optionally store `token.refresh_token` (GitHub OAuth app tokens do not expire by default, so a refresh flow is unnecessary).

### Session Strategy
- Use JWT strategy (default in v5). No database adapter needed initially.
- Configure `session.updateAge = 12 * 60 * 60` (12 hours) so `getServerSession` can be cached.

## Client Usage
- Create `lib/auth.ts` exporting `auth()` (server helper) and `signIn`, `signOut` wrappers from `next-auth/react`.
- Provide `SessionProvider` in `Providers` component (`app/providers.tsx` or `components/providers/session-provider.tsx`).
- Expose `useSession` hook for client components needing the GitHub token (e.g., wizard steps).

## Token Access Rules
- Block form submission if `session.githubAccessToken` missing.
- Before generating PR, verify scopes include `public_repo`; surface error message pointing users to re-auth.
- Store minimal session data in browser; all heavy GitHub interactions happen server-side via route handlers using `auth()` to prevent token leakage.

## Security Considerations
- Use HTTPS in production to avoid token interception.
- Mark `app/api/github/*` routes as POST-only and apply CSRF by calling `auth()` to ensure a valid session.
- Never persist the access token beyond the in-memory session/JWT; pass to Octokit per request.

