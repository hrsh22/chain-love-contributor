# UI & Flow Outline

## Visual Direction
- Adopt the widget palette (dark gray background with warm accent orange). Use the CSS variables defined in `external-widget/src/app/globals.css` (`--gray-*`, `--accent-*`) and fonts (`Inter`, `Manrope`).
- Employ dashed accent separators (`dash-accent`, `dash-top-accent`, `dash-bottom-accent`) for section dividers, mirroring the GitBook widget.
- Use rounded cards with subtle sand-tone borders for content blocks and accent buttons with gradient-on-hover similar to `external-widget/src/components/ui/buttons/action-button.tsx`.
- Maintain generous 24–32px spacing between sections and use 12-column layout that collapses to stacked cards on mobile.

## End-to-End User Flow
1. **Landing / Overview**
   - Hero card summarising Chain.Love and why the user should contribute.
   - Quick CTA: `Connect GitHub` (disabled until NextAuth session exists).
   - Secondary links: Style guide, Provider vs Network explainer, bonus tasks list.
2. **Orientation Modal/Panel (on first visit)**
   - Explain difference between adding a provider and adding a network entry.
   - Use two side-by-side cards referencing the graphics from `public/chainlove.png` or simplified icons.
   - CTA buttons: `Start with Provider` or `Start with Network`.
3. **Provider/Network Selector Step**
   - Stepper at top (Overview → Details → Review → Submit).
   - Selection persists in form context; highlight `providers` vs `networks` ramifications (inheritance vs overrides).
4. **Data Collection Wizard**
   - Multi-step form grouped by logical sections:
     - **Basics**: plan, slug preview, chain (when applicable), booleans toggles.
     - **Pricing & SLAs**: price, access/query rate, uptime/bandwidth.
     - **Features & Regions**: JSON-list fields presented as tokenised multi-selects.
     - **Links**: Action buttons, docs URLs.
   - Provide contextual sidebar referencing schema snippet from `docs/data-model.md`.
   - Surfaced validation state + progress indicator.
5. **Style-Guide Validation**
   - Runs Zod validation plus custom checks (uppercase booleans, JSON arrays).
   - Show pass/fail badges with inline fix suggestions.
6. **Review & Diff Preview**
   - Render before/after CSV patch (pretty table) and provider reference summary.
   - Allow edit/confirm; show branch name generator and PR title/description preview.
7. **Submission Success**
   - Confirmation card with link to created PR, plus bonus checklist (star repo, follow on X, join Telegram, share on discussion).
   - Provide option to start another submission.

## Core Page Layout
- `app/layout.tsx`: apply fonts + dark theme background; wrap content in providers for NextAuth and React Query.
- `app/page.tsx`: render hero layout + wizard container.
- `components/ui/top-nav.tsx`: brand logo (heart icon) + session avatar + theme toggle.
- `components/wizard/stepper.tsx`: horizontal step indicator using accent palette.
- `components/wizard/provider-network-cards.tsx`: radio cards explaining the two pathways.
- `components/wizard/form-section.tsx`: card wrapper with dashed borders for each step.
- `components/wizard/list-input.tsx`: multi-select chips for JSON fields with presets pulled from widget config.
- `components/wizard/validation-summary.tsx`: styled callouts mapping validation results to style guide rules.
- `components/wizard/review-table.tsx`: two-column table comparing provider vs network output (leveraging existing data-table styles).

## Reusable Styling Tokens
- Buttons: reuse shadcn button with accent gradient (#F58F3D → #FDB960) and neutral outline style for secondary actions.
- Cards: background `bg-gray-2`, border `border-sand-6`, subtle inner shadow.
- Typography: headings in `Manrope` semi-bold, body in `Inter`.
- Icons: use lucide-react icons, tinted with accent color for interactive elements.

## Responsive Considerations
- Collapse stepper into vertical timeline on screens <768px.
- Use sliding drawer for orientation content on mobile.
- Ensure forms use single-column stacking and retain persistent CTA bar at bottom (floating action bar similar to widget's floating-bar component).

