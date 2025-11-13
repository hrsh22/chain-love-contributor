## Documentation & Demo Plan

### README Structure
1. **Title & Badge Block**
   - Project name, MIT license badge, live demo link (if deployed).
2. **Overview**
   - 2–3 sentences summarising purpose: submit Chain.Love contributions without GitHub expertise.
3. **Key Features**
   - Bullet list: Guided form, Style guide validation, GitHub OAuth & automated PR.
4. **Screenshots / GIF**
   - Landing, form step, review, success.
5. **Quick Start**
   - Prerequisites (Node, pnpm/npm).
   - Installation steps.
   - Environment variables table (`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `NEXTAUTH_SECRET`, optional `UPSTREAM_OWNER`, `UPSTREAM_REPO`).
   - Commands: `npm install`, `npm run dev`.
6. **Usage Flow**
   - Step-by-step: connect GitHub → choose category → fill form → review → submit PR.
7. **Architecture**
   - Diagram or description covering Next.js App Router, NextAuth, Octokit API services, validation layer.
8. **Contributing & License**
   - Note MIT license in repo root.
9. **Bonus Actions**
   - Links to star repo, follow X, join Telegram, post in Discussion #41.

### Demo Video (1–2 min)
**Script Outline**
1. **Intro (10s)**: Explain goal of Chain.Love PR helper, mention GitHub OAuth.
2. **UI Tour (20s)**: Show landing page, design parity with widget.
3. **Flow Walkthrough (50s)**:
   - Connect GitHub.
   - Choose category and scope.
   - Fill sample provider entry (highlight validations).
   - Review screen with style guide checklist.
   - Submit and display PR URL.
4. **Bonus Highlights (20s)**: Mention bonus actions, CSV download, security messaging.
5. **Outro (10s)**: Provide repo link, mention MIT license.

### Recording Tips
- Use 1080p window capture with dark theme consistent with widget palette.
- Zoom on key form sections when explaining validations.
- Include callout overlay for PR URL and style checks.


