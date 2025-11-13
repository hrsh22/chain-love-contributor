## Provider vs Network Submission Rules

### When to Add a Provider Entry
- Use `providers/<category>.csv` when the information applies to multiple networks or should become a reusable base record.
- Provider rows hold canonical data (display name, pricing, capabilities) that network tables inherit via `!provider:<slug>`.
- Required fields depend on the category schema (see below); `slug` must be globally unique per CSV and follows lowercase kebab-case (`provider-plan-scope`).

### When to Add a Network Entry
- Add rows under `networks/<chain>/<category>.csv` for chain-specific availability or overrides (e.g., pricing for Base mainnet vs testnet).
- Reference reusable providers with `!provider:<slug>` in the `provider` column; leave other cells blank to inherit values.
- Provide explicit overrides by filling the cell; inheritance copies only into blank cells. The `slug` column never inherits and must stay unique.

### Override Hierarchy
1. Network row cell (non-empty) wins.
2. Otherwise, inherit provider cell (if provider row exists with matching slug).
3. Fields remain blank if neither entry supplies a value.
- Literal values such as `NULL` or `null` are treated as filled and **block inheritance**. Prefer empty cells to inherit.

### Boolean & JSON Columns
- Booleans must use uppercase `TRUE`/`FALSE`.
- JSON fields (`availableApis`, `actionButtons`, `regions`, etc.) require valid JSON arrays. Keep labels consistent with existing data (e.g., `["Global"]`).

### Category Schema Highlights
- **RPC** (`providers/rpc.csv` vs `networks/<chain>/rpc.csv`): network tables add `chain` after `nodeType`, place `trial` before JSON columns, and move `starred` near the end. Capture plan, node type, pricing, SLAs, feature arrays, and action links.
- **Analytics, Explorer, Faucet, Indexing, Oracle, Bridge**: network versions insert `chain` after provider (except categories like `devTool`/`wallet` that are chain-agnostic). Maintain JSON columns and booleans per schema definitions in the wiki.
- **DevTool & Wallet**: same headers in providers and networks; add entries directly to providers when reusable, or to network files when the tool is chain-specific.

### Input Checklist for the App
- Ask users to pick category first, then present mandatory fields (`slug`, `provider`, `plan`, `chain`, etc.) based on that schema.
- Offer toggles or select inputs for enumerated values (plan types, booleans) to ensure consistent serialization.
- Generate slugs automatically from provider + plan + scope but allow user confirmation/edit.
- When adding a network entry referencing a provider, create/update the provider row first, then write the network row with `!provider:<slug>`.
- Validate JSON arrays before commit and reuse existing terminology for features, regions, and action button labels.


