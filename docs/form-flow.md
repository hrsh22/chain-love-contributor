## Chain.Love PR App – UX Flow Notes

### Visual Language Parity
- Base palette: reuse widget HSL tokens (`--gray-*`, `--accent-*`) and combine with dark background (`bg-gray-1`) plus sand accent borders (`dash-accent` utilities).
- Typography: import Inter + Manrope pairing (Manrope for headings, Inter body). Mirror widget spacing using `px-6 py-8` sections with rounded corners and subtle border (`border-gray-4/60`).
- Components: adapt pill buttons, split cards, and dashed separators (`dash-top-accent`) for explanatory boxes.

### Screen Flow
1. **Landing / Overview**
   - Hero card explaining purpose with CTA `Connect GitHub`.
   - Secondary panel summarising provider vs network differences; tabs toggle between “Provider” and “Network Override” bullet lists.
   - Bonus action checklist (star repo, follow X, etc.) surfaced in sidebar.
2. **Auth Gate**
   - On CTA click, invoke NextAuth GitHub sign-in modal; upon success, redirect to form wizard.
   - Display authenticated GitHub avatar + logout in top bar.
3. **Category & Scope Selection**
   - Stepper panel with two cards:
     - Category picker (RPC, Explorer, Wallet, etc.) via grid buttons using icon + label.
     - Submission scope radio: `New provider`, `Network entry referencing provider`, `Network-only entry`.
   - Inline helper tooltip referencing style guide when `Network entry referencing provider` is chosen.
4. **Provider Details Form**
   - Render dynamic form sections driven by schema metadata:
     - Required fields pinned at top with badges “Required”.
     - JSON list fields use multi-select chips with add/remove controls (reuse widget `tags` UI).
     - Booleans rendered as toggle switches (shadcn `Switch` with accent color).
   - Auto-slug preview (readonly field with edit icon).
   - Validation summary sidebar shows Zod errors in-line.
5. **Network Overrides (conditional)**
   - If network flow selected, show table-like cards for mainnet/testnet variants.
   - Provide `Inherit default` toggles that blank out overrides to fall back to provider values.
6. **Review & Compliance Check**
   - Read-only summary cards comparing provider vs network fields.
   - Run style-guide validation; feedback surfaced as checklist (green check / orange warning).
   - “Download CSV snapshot” optional action for transparency.
7. **Submission Progress**
   - Progress modal with steps: `Preparing branch → Uploading files → Opening PR`.
   - Success screen shows PR link, copyable summary, and reminders for bonus actions.

### Reusable Layout Blocks
- `ShellLayout`: sticky header with logo, auth state, and optional theme toggle.
- `Stepper`: vertical indicator with small dot connectors; highlight active step in accent.
- `HelpDrawer`: slide-over referencing GitBook docs; triggered via “Need help?” link on each step.

### Mobile Considerations
- Collapse stepper into top progress bar on narrow screens.
- Use accordions for multi-section forms to reduce scroll.

### Empty & Error States
- Not signed in → display illustration from widget `nothing-found.svg`.
- GitHub rate limit → inline alert using accent orange (`--warning`).


