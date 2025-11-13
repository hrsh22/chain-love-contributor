## GitHub Automation Plan

### Client Setup
- Use Octokit REST client instantiated per request with user OAuth token (scopes `repo`, `read:user`).
- Helper in `lib/github/github-client.ts` exporting typed wrappers for:
  - `getOrCreateFork(owner, repo)`
  - `ensureBranch({ owner, repo, base, head })`
  - `commitFiles({ owner, repo, branch, files })`
  - `openPullRequest({ owner, repo, head, base, title, body })`

### High-Level Sequence
1. **Load Repository State**
   - Fetch upstream default branch (typically `main`) and latest SHA.
   - Retrieve relevant CSV file(s) via `GET /repos/{owner}/{repo}/contents/{path}` to confirm headers and existing rows.
2. **Validate Slug Uniqueness**
   - Scan existing CSV entries for conflicting `slug`. Surface error before mutating GitHub.
3. **Prepare Fork & Branch**
   - Call `GET /repos/{user}/{repo}` to check fork; if 404, `POST /repos/{owner}/{repo}/forks`.
   - Wait for fork readiness (poll `GET /repos/{user}/{repo}`).
   - Create branch in fork: `POST /repos/{user}/{repo}/git/refs` pointing to upstream `main` SHA (or `GET /repos/{owner}/{repo}/git/refs/heads/{branch}` to re-use).
   - Branch naming convention: `chainlove/add-{slug}-{timestamp}`.
4. **Generate Updated Files**
   - Use internal CSV serializer to insert new row(s) in correct sorted position (alphabetical by slug).
   - Convert updated CSV to base64 content for GitHub API.
5. **Commit Changes**
   - For each file, call `PUT /repos/{user}/{repo}/contents/{path}` with:
     ```json
     {
       "message": "feat: add <provider> <category>",
       "content": "<base64 CSV>",
       "branch": "<branch>",
       "sha": "<existing file sha>"
     }
     ```
   - Batched commit via tree API if multiple files change:
     - Create blobs for each file.
     - Create tree referencing parent SHA.
     - Create commit and update ref (`PATCH /git/refs/heads/{branch}`).
6. **Open Pull Request**
   - `POST /repos/Chain-Love/chain-love/pulls` with:
     - `head: "{username}:{branch}"`
     - `base: "main"`
     - `title`: `Add <provider> <category> entry`
     - `body`: include checklist (category, network, style verification results, CSV diff summary).
7. **Post-Submission Metadata**
   - Store PR URL and number in response to user.
   - Offer quick links to star repo, follow social channels, etc.

### Error Handling
- Rate limits: catch `403` with `X-RateLimit-Remaining=0`; prompt user to retry later.
- Merge conflicts: if `PUT` returns 409, prompt to re-sync (re-fetch file and reapply).
- Token expiration: detect `401` and force re-authentication.

### Telemetry / Status Updates
- Expose progress events via Server-Sent Events (SSE) or websockets:
  - `forking`, `branching`, `committing`, `creating-pr`.
- Log Octokit request IDs for debugging (but keep server-side).



