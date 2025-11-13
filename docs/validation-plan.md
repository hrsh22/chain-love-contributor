## Validation & Data Transformation Plan

### Schema Strategy
- Define category-specific Zod schemas under `lib/schemas/<category>.ts`.
- Expose discriminated union keyed by `category` so the form wizard can switch dynamically:
  ```ts
  const baseSubmissionSchema = z.object({
    category: z.enum(["rpc","wallet","explorer","analytics","bridge","faucet","oracle","indexing","devTool"]),
    scope: z.enum(["provider","network-reference","network-direct"]),
    network: z.string().optional(), // required when scope !== "provider"
  });
  ```
- Compose final schema via `.merge()` with category-specific shape chosen via `.superRefine`.
- Use helper primitives:
  - `slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)`
  - `jsonArraySchema = z.string().transform(parseJSONArray).pipe(z.array(z.string()))`
  - `booleanSchema = z.boolean().transform(v => (v ? "TRUE" : "FALSE"))`

### JSON Columns
- Capture arrays via structured inputs (chips). Serialize through helper:
  ```ts
  const toJsonArray = (values: string[]) => values.length ? JSON.stringify(values) : "";
  ```
- Validate against allowed values when enumerations exist (e.g., `plan` in RPC).

### Category Highlights
- **RPC**:
  ```ts
  export const rpcSchema = z.object({
    slug: slugSchema,
    provider: z.string().min(1),
    plan: z.enum(["Free","Pay-as-you-go","Enterprise","Dedicated","Custom"]),
    nodeType: z.enum(["Recent-State","Full Archive","Light","Other"]).or(z.string().min(1)),
    accessPrice: z.string().optional(),
    queryPrice: z.string().optional(),
    uptimeSla: z.string().optional(),
    bandwidthSla: z.string().optional(),
    blocksBehindSla: z.string().optional(),
    starred: booleanSchema,
    trial: booleanSchema,
    availableApis: z.array(z.string()).optional(),
    limitations: z.array(z.string()).optional(),
    securityImprovements: z.array(z.string()).optional(),
    monitoringAndAnalytics: z.array(z.string()).optional(),
    regions: z.array(z.string()).optional(),
    verifiedUptime: z.string().optional(),
    verifiedLatency: z.string().optional(),
    verifiedBlocksBehindAvg: z.string().optional(),
    actionButtons: z.array(actionButtonSchema).max(2),
    address: z.string().optional(),
  });
  ```
- **Network Overrides**: extend provider schema with `chain`, reorder fields during serialization. Provide override schema that marks fields optional and allows empty string for inheritance.
- **Wallet / DevTool**: share base schema; boolean toggles mapped to uppercase strings.

### Transformation Pipeline
1. **Form data → canonical object** via Zod parse using rich types (arrays/booleans).
2. **Canonical object → CSV row**:
   - Compose using helper `toCsvRow(schema, data, { mode: "provider" | "network" })`.
   - Ensure column ordering matches upstream files (hardcode order per category).
   - Convert arrays to JSON strings; booleans to `TRUE`/`FALSE`; blanks to empty string.
3. **Network reference flow**:
   - Output provider row (if new) and network row with `!provider:<slug>` plus overrides (empty string for inherited columns).

### Style Guide Guardrails
- `slug` auto-generated based on provider/plan/chain; Zod ensures uniqueness by checking fetched CSV (async refinement comparing existing slugs).
- `actionButtons` limited to two entries; each entry validated as `[Label](URL)` using regex `/^\\[[^\\]]+\\]\\(https?:\\/\\/.+\\)$/`.
- Ensure JSON arrays are sorted lexicographically to minimize diff noise (apply `.transform(values => [...values].sort())`).

### Error Reporting
- Use Zod issue codes to map to UI field errors.
- Attach `superRefine` for cross-field constraints (e.g., `chain` required when scope ≠ `provider`, `plan` needed for RPC).
- Provide human-readable messages aligned with style guide phrasing (“Booleans must be TRUE/FALSE. Toggle is required.”).
# Validation & Transformation Plan

## Guiding Principles
- **Schema-first**: Use Zod to describe each service category. Schemas validate the raw form payload before any GitHub operation.
- **Normalized booleans**: Represent toggle fields as booleans in the form and convert to `TRUE`/`FALSE` during serialization.
- **JSON list safety**: Capture list fields as string arrays; only stringify to JSON in the final CSV payload.
- **Blank vs `NULL`**: Treat empty strings as intentional overrides; only emit `NULL` where the upstream dataset already relies on it.

## Core Building Blocks
```ts
const snakeCase = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const booleanField = z.boolean().default(false);
const jsonListField = z.array(z.string().trim().min(1)).transform((items) =>
  items.length ? JSON.stringify(items) : ''
);
const optionalText = z.string().trim().optional().transform((value) => value ?? '');
```

`slug` handling:
```ts
const slugField = z
  .string()
  .regex(/^[a-z0-9-]+$/)
  .or(z.literal(''))
  .transform((value, ctx) => {
    if (value) return value;
    const provider = ctx.parent?.provider ?? '';
    const chain = ctx.parent?.chain ?? '';
    const plan = ctx.parent?.plan ?? '';
    return snakeCase([provider, chain, plan].filter(Boolean).join('-'));
  });
```

## Shared Fragments
- `commonProviderFields` (providers folder): `slug`, `provider`.
- `commonNetworkFields`: `slug`, `provider`, `chain`.
- `pricingFragment`: `accessPrice`, `queryPrice`, `price`, etc. (strings).
- `slaFragment`: `uptimeSla`, `bandwidthSla`, `blocksBehindSla`, `supportSla`.
- `actionButtons`: array of `{ label: string; href: string }` -> stringify as `["[Label](URL)"]`.

## Category Schemas
For each category we define a provider schema and a network schema. Example for RPC:

```ts
const rpcCommon = {
  plan: z.enum(['Free', 'Pay-as-you-go', 'Enterprise', 'Dedicated', 'Custom']).describe('Plan/tier'),
  nodeType: z.enum(['Recent-State', 'Full Archive', 'Custom']).optional().transform((value) => value ?? ''),
  accessPrice: optionalText,
  queryPrice: optionalText,
  uptimeSla: optionalText,
  bandwidthSla: optionalText,
  blocksBehindSla: optionalText,
  trial: booleanField.transform((value) => (value ? 'TRUE' : 'FALSE')),
  availableApis: jsonListField,
  limitations: jsonListField,
  securityImprovements: jsonListField,
  monitoringAndAnalytics: jsonListField,
  regions: jsonListField,
  verifiedUptime: optionalText,
  verifiedLatency: optionalText,
  verifiedBlocksBehindAvg: optionalText,
  actionButtons: z
    .array(
      z.object({
        label: z.string().trim().min(1),
        href: z.string().url(),
      })
    )
    .max(2)
    .transform((buttons) =>
      buttons.length
        ? JSON.stringify(buttons.map(({ label, href }) => `[${label}](${href})`))
        : ''
    ),
  address: optionalText,
  starred: booleanField.transform((value) => (value ? 'TRUE' : 'FALSE')),
};

export const rpcProviderSchema = z.object({
  ...commonProviderFields,
  ...rpcCommon,
});

export const rpcNetworkSchema = z.object({
  ...commonNetworkFields,
  plan: rpcCommon.plan,
  nodeType: rpcCommon.nodeType,
  chain: z.string().trim().min(1),
  // reuse remainder from rpcCommon
}).merge(z.object(Omit<rpcCommon, 'plan' | 'nodeType'>));
```

Repeat the pattern (with tailored fields) for: `analytics`, `bridge`, `devTool`, `explorer`, `faucet`, `indexing`, `oracle`, `wallet`.

## Provider Reference Handling
```ts
const providerReferenceSchema = z.object({
  referenceSlug: z.string().trim().regex(/^[a-z0-9-]+$/),
  overrideFields: rpcNetworkSchema.partial(), // category-specific schema with optional overrides
});
```
During serialization:
1. Validate overrides using the category-specific schema.
2. Generate the final row by merging provider defaults (fetched from repo) with override fields.
3. When writing to CSV, set the `provider` cell to `!provider:<referenceSlug>` before merging; the merge result is only used for validation preview.

## Transformation Pipeline
1. **Form Submit → Schema**: Validate using category-specific schema (provider or network).
2. **Normalization**: Transform booleans, JSON arrays, and optional text as above. The schema `.transform` steps produce strings ready for CSV.
3. **CSV Row Build**:
   ```ts
   const headers = headersForCategory(category, scope); // based on docs/data-model.md
   const row = headers.map((header) => result[header] ?? '');
   ```
4. **Diff Generation**: Compare against existing parsed CSV (using Papaparse or `d3-dsv`) to produce patch preview.
5. **Style Checks**: Additional assertions (slug uniqueness, limited button count, JSON parse round-trip) run post-validation; failures block PR creation.

## Error Surfacing
- Use Zod issue codes for inline field errors.
- Collect cross-field issues (duplicate slug, missing provider reference) in a separate summary list feeding the validation step UI (`components/wizard/validation-summary`).

## Extensibility
- Expose schema registry:
  ```ts
  export const categorySchemas = {
    rpc: { provider: rpcProviderSchema, network: rpcNetworkSchema },
    ...
  } satisfies Record<Category, { provider: ZodTypeAny; network: ZodTypeAny }>;
  ```
- Allows form wizard to dynamically load schema metadata (field labels, helper text) via introspection (e.g., `schema.describe()` + custom metadata).

