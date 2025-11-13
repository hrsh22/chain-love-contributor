# Chain.Love Data Model Notes

## Repository Structure

- `providers/<category>.csv`: canonical definition of a provider for each service category. Use when data applies across multiple networks or you need a reusable base entry.
- `networks/<network>/<category>.csv`: chain-specific view. Rows may reference providers via `!provider:<slug>` and override per-network fields.
- CSV schemas are category-specific but remain consistent between `providers` and `networks` (network tables usually add a `chain` column and sometimes re-order `starred`/`trial`).

## Provider References & Overrides

- Reference a provider inside any network CSV with `!provider:<provider-slug>`.
- During processing, Chain.Love replaces the `provider` cell with the canonical provider name and inherits any blank fields from the provider row (same category).
- Non-blank cells in the network row always win. Leave a cell empty (not `NULL`/`null`) to inherit the provider value.
- `slug` never inherits; it must stay unique per file.
- Add a reusable provider to `providers/<category>.csv` first, then reference it from networks. Add a network-only row directly when the entry is unique for that chain.

## Style Guide Essentials

- Slugs are lowercase kebab-case, unique per file, and typically combine provider + chain (e.g., `quicknode-mainnet-recent-state`).
- Booleans must be uppercase `TRUE`/`FALSE`.
- JSON columns expect valid JSON arrays (`["Docs","Website"]`). Validate before committing.
- Reuse existing naming, especially for features and regions (e.g., `["Global"]`).
- Leave cells blank to represent “unknown / inherit”; avoid literals like `NULL` unless the upstream data already uses them.

## Category Schemas

Column order matters. The lists below reflect the current headers in the upstream repo.

### Analytics

- Provider CSV (`providers/analytic.csv`): `slug`, `provider`, `dataSources`, `hasDashboard`, `availableApis`, `price`, `starred`, `actionButtons`
- Network CSV (`networks/<chain>/analytic.csv`): adds `chain` after `provider`.
- Key rules: `hasDashboard` is required (TRUE/FALSE). `dataSources`, `availableApis`, `actionButtons` are JSON arrays.

### Bridge

- Provider CSV: `slug`, `provider`, `technology`, `openSource`, `support`, `starred`, `availableApis`, `monitoringAndAnalytics`, `additionalFeatures`, `assetTypes`, `price`, `economicalSecurity`, `economicalSecurityNote`, `auditsPerformed`, `decentralizationModel`, `sdk`, `actionButtons`, `supportedChains`, `txSpeedSla`, `throughputSla`
- Network CSV: inserts `chain` after `provider` and shifts `txSpeedSla`, `throughputSla` ahead of `price`.
- Booleans such as `openSource` use TRUE/FALSE. Lists (`availableApis`, `additionalFeatures`, `supportedChains`, etc.) are JSON arrays.

### Dev Tool

- Provider CSV: `slug`, `tag`, `provider`, `toolType`, `price`, `description`, `starred`, `actionButtons`
- Network CSV (`networks/<chain>/devTool.csv`): same header; currently no `chain` column because dev tools are often multi-chain.
- `tag` drives categorisation; keep consistent with existing values.

### Explorer

- Provider CSV: `slug`, `provider`, `technology`, `monitoringAndAnalytics`, `additionalFeatures`, `starred`, `availableApis`, `sdk`, `searchCapabilities`, `smartContractsVerifications`, `fullHistory`, `pricing`, `actionButtons`
- Network CSV: adds `chain` after `provider` and moves `starred` near the end. `availableApis`, `searchCapabilities`, `actionButtons` use JSON lists.

### Faucet

- Provider CSV: `slug`, `provider`, `requiresLogin`, `hasCaptcha`, `requiredMainnetBalance`, `price`, `starred`, `actionButtons`, `additionalNotes`, `dripLimitAmount`, `dripLimitPeriod`
- Network CSV: adds `chain` after `provider` and orders quota fields (`dripLimitAmount`, `dripLimitPeriod`, `additionalNotes`) before `starred`.
- `requiresLogin`, `hasCaptcha` are TRUE/FALSE. Use human-readable strings for price and quota fields.

### Indexing

- Provider CSV: `slug`, `provider`, `address`, `technology`, `plan`, `trial`, `accessPrice`, `queryPrice`, `starred`, `availableApis`, `limitations`, `securityImprovements`, `monitoringAndAnalytics`, `regions`, `additionalFeatures`, `verifiedUptime`, `verifiedLatency`, `verifiedBlocksBehindAvg`, `actionButtons`, `uptimeSla`, `bandwidthSla`, `blocksBehindSla`, `supportSla`
- Network CSV: adds `chain` after `provider` and groups SLA fields before `starred`; remainder mirrors provider schema.
- `trial` requires TRUE/FALSE. SLA and pricing columns are free text; JSON arrays capture features (`availableApis`, `securityImprovements`, etc.).

### Oracle

- Provider CSV: `slug`, `provider`, `technology`, `starred`, `availableApis`, `monitoringAndAnalytics`, `additionalFeatures`, `dataTypes`, `decentralizationModel`, `economicalSecurity`, `economicalSecurityNote`, `sdk`, `auditsPerformed`, `actionButtons`
- Network CSV: adds `chain` after `provider`. The remaining columns match provider schema.

### RPC

- Provider CSV: `slug`, `provider`, `plan`, `nodeType`, `accessPrice`, `queryPrice`, `uptimeSla`, `bandwidthSla`, `blocksBehindSla`, `starred`, `trial`, `availableApis`, `limitations`, `securityImprovements`, `monitoringAndAnalytics`, `regions`, `verifiedUptime`, `verifiedLatency`, `verifiedBlocksBehindAvg`, `actionButtons`, `address`
- Network CSV: inserts `chain` after `nodeType`, moves `trial` ahead of the JSON columns, and relocates `starred` near the end.
- `plan` must use approved values (Free, Pay-as-you-go, Enterprise, Dedicated, etc.). `availableApis`, `limitations`, `securityImprovements`, `monitoringAndAnalytics`, `regions`, `actionButtons` are JSON arrays.

### Wallet

- Provider CSV: `slug`, `provider`, `openSource`, `supportedPlatforms`, `custodial`, `mfa`, `msig`, `hardware`, `keyExport`, `native`, `evm`, `tendermint`, `tokensSupport`, `staking`, `price`, `support`, `audit`, `languages`, `starred`, `actionButtons`
- Network CSV: same header (wallet data is generally chain-agnostic).
- Treat capability flags (`openSource`, `custodial`, `mfa`, `msig`, etc.) as TRUE/FALSE. Lists such as `supportedPlatforms`, `languages`, `actionButtons` are JSON arrays.

## Input Checklist for the Submission App

- Identify the service category first; load the corresponding schema above.
- Collect mandatory fields (`slug`, `provider`, `plan`, `chain`, etc.) explicitly; derive the slug automatically when possible.
- Capture optional JSON list fields with structured inputs to guarantee valid JSON output.
- Offer toggles for TRUE/FALSE columns to enforce uppercase serialization.
- During PR generation, decide whether to:
    1. Create/update a provider row under `providers/<category>.csv`, then reference it from the network file, or
    2. Add a direct network row without a provider reference (when it is chain-specific).
- When referencing a provider, ensure the provider row exists (create it if not) before writing `!provider:<slug>` in the network CSV.
