import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  categoryEnum,
  scopeEnum,
  getProviderSchema,
  getNetworkOverrideSchema,
  getNetworkDirectSchema,
  serializeProviderRow,
  serializeNetworkOverrideRow,
  serializeNetworkDirectRow,
  toCsvLine,
  type ProviderValues,
  type NetworkOverrideValues,
  type NetworkDirectValues,
  type SubmissionCategory,
  type SubmissionScope,
} from "@/lib/validation";
import { GitHubSubmissionService } from "@/lib/github";
import { buildCsvWithRow } from "@/lib/github/csv-utils";
import { slugifyForBranch } from "@/lib/github/utils";
import { z } from "zod";

const CATEGORY_LABELS: Record<SubmissionCategory, string> = {
  rpc: "RPC Provider",
  analytics: "Analytics",
  bridge: "Bridge",
  devTool: "Developer Tool",
  explorer: "Explorer",
  faucet: "Faucet",
  indexing: "Indexing",
  oracle: "Oracle",
  wallet: "Wallet",
};

const SCOPE_LABELS: Record<SubmissionScope, string> = {
  provider: "Provider entry",
  "network-reference": "Network entry referencing provider",
  "network-direct": "Network-only entry",
};

const requestSchema = z.object({
  category: categoryEnum,
  scope: scopeEnum,
  provider: z.unknown().optional(),
  network: z.unknown().optional(),
  chainFolder: z.string().optional(),
});

const makeJson = (data: unknown, status = 200) =>
  NextResponse.json(data, { status });

export async function POST(request: Request) {
  try {
    const session = await auth();

    if (!session || !session.accessToken) {
      return makeJson({ error: "Authentication required." }, 401);
    }

    const payload = requestSchema.parse(await request.json());
    const { category, scope } = payload;

    let provider: ProviderValues | undefined;
    let network: NetworkOverrideValues | NetworkDirectValues | undefined;

    if (scope !== "network-direct") {
      if (!payload.provider) {
        return makeJson({ error: "Provider payload is required." }, 400);
      }
      provider = getProviderSchema(category).parse(payload.provider);
    }

    if (scope !== "provider") {
      if (!payload.network) {
        return makeJson({ error: "Network payload is required." }, 400);
      }
      network =
        scope === "network-reference"
          ? getNetworkOverrideSchema(category).parse(payload.network)
          : getNetworkDirectSchema(category).parse(payload.network);
    }

    const service = new GitHubSubmissionService(session.accessToken);
    const fork = await service.ensureFork();
    const baseBranch = await service.resolveBaseBranch();

    const contributorLogin =
      (session as unknown as { githubLogin?: string }).githubLogin ??
      session.user?.name ??
      session.user?.email ??
      "unknown";

    const primarySlug =
      provider?.slug ??
      (network ? (network.slug as string | undefined) ?? "" : "");

    if (!primarySlug) {
      return makeJson({ error: "Unable to resolve submission slug." }, 400);
    }

    const scopeLabel =
      scope === "provider"
        ? "provider"
        : scope === "network-reference"
          ? "network"
          : "network-direct";

    const branchName = slugifyForBranch(
      "add",
      primarySlug,
      category,
      scopeLabel,
      Math.floor(Date.now() / 1000).toString(),
    );

    await service.deleteBranchIfExists({
      owner: fork.owner,
      repo: fork.repo,
      branch: branchName,
    });

    await service.ensureWorkingBranch({
      forkOwner: fork.owner,
      forkRepo: fork.repo,
      branchName,
    });

    const filesToCommit = [];

    let providerCsvLine: string | undefined;
    let networkCsvLine: string | undefined;

    if (provider) {
      providerCsvLine = toCsvLine(serializeProviderRow(category, provider));
      const providerPath = `providers/${category}.csv`;
      let providerContent: string | null = null;

      try {
        const upstream = await service.getFileContent({
          path: providerPath,
        });
        providerContent = upstream.content;
      } catch {
        providerContent = null;
      }

      const nextContent = buildCsvWithRow({
        existingContent: providerContent,
        category,
        type: "provider",
        slug: provider.slug,
        newRow: providerCsvLine,
      });

      filesToCommit.push({
        path: providerPath,
        content: nextContent,
      });
    }

    if (network && providerCsvLine !== undefined) {
      // Ensure provider reference uses !provider slug.
      if (scope === "network-reference") {
        const expected = `!provider:${provider?.slug}`;
        if (
          typeof network.provider === "string" &&
          network.provider !== expected
        ) {
          throw new Error(
            `Network entry must reference provider slug via "${expected}".`,
          );
        }
      }
    }

    if (network) {
      networkCsvLine =
        scope === "network-reference"
          ? toCsvLine(
            serializeNetworkOverrideRow(
              category,
              network as NetworkOverrideValues,
            ),
          )
          : toCsvLine(
            serializeNetworkDirectRow(
              category,
              network as NetworkDirectValues,
            ),
          );

      const chain = (network as { chain?: string }).chain?.trim();
      if (!chain) {
        return makeJson(
          { error: "Network chain must be provided for network submissions." },
          400,
        );
      }

      const folderName =
        payload.chainFolder?.trim() ||
        chain.toLowerCase().replace(/[^a-z0-9-]/gi, "-");
      const networkPath = `networks/${folderName}/${category}.csv`;

      let networkContent: string | null = null;

      try {
        const upstream = await service.getFileContent({
          path: networkPath,
        });
        networkContent = upstream.content;
      } catch {
        networkContent = null;
      }

      const nextContent = buildCsvWithRow({
        existingContent: networkContent,
        category,
        type: "network",
        slug: network.slug,
        newRow: networkCsvLine,
      });

      filesToCommit.push({
        path: networkPath,
        content: nextContent,
      });
    }

    if (filesToCommit.length === 0) {
      return makeJson({ error: "No changes to commit." }, 400);
    }

    await service.commit({
      owner: fork.owner,
      repo: fork.repo,
      branch: branchName,
      message: `feat: add ${CATEGORY_LABELS[category]} entry (${primarySlug})`,
      files: filesToCommit,
    });

    const prTitle = buildPullRequestTitle({
      category,
      scope,
      provider,
      network,
      chainFolder: payload.chainFolder,
    });
    const prBody = buildPullRequestBody({
      category,
      scope,
      provider,
      network,
      contributorLogin,
      providerCsvLine,
      networkCsvLine,
      chainFolder: payload.chainFolder,
    });

    const pr = await service.createPullRequest({
      headBranch: branchName,
      headOwner: fork.owner,
      title: prTitle,
      body: prBody,
      baseBranch,
    });

    return makeJson({
      pullRequestUrl: pr.html_url,
      number: pr.number,
      branch: branchName,
      fork,
    });
  } catch (error) {
    console.error(error);
    if (error instanceof z.ZodError) {
      return makeJson({ error: error.issues }, 400);
    }
    const message =
      error instanceof Error ? error.message : "Unexpected server error.";
    return makeJson({ error: message }, 500);
  }
}

function buildPullRequestBody({
  category,
  scope,
  provider,
  network,
  contributorLogin,
  providerCsvLine,
  networkCsvLine,
  chainFolder,
}: {
  category: SubmissionCategory;
  scope: SubmissionScope;
  provider?: ProviderValues;
  network?: NetworkOverrideValues | NetworkDirectValues;
  contributorLogin: string;
  providerCsvLine?: string;
  networkCsvLine?: string;
  chainFolder?: string;
}) {
  const summaryLines = [
    `Added ${CATEGORY_LABELS[category]} data via the ${SCOPE_LABELS[scope].toLowerCase()}.`,
    provider ? `Provider slug: \`${provider.slug}\`.` : undefined,
    network ? `Network slug: \`${network.slug}\`.` : undefined,
  ].filter(Boolean);

  const networksAffected =
    (network && "chain" in network && network.chain) ||
    (chainFolder ?? (scope === "provider" ? "global" : "unspecified"));

  const categoriesAffected = category;

  const csvRows = [providerCsvLine, networkCsvLine].filter(
    (row): row is string => typeof row === "string" && row.trim().length > 0,
  );

  const additionalNotes = [
    `Generated via Chain.Love submission wizard by @${contributorLogin}.`,
    csvRows.length
      ? `CSV preview:\n\`\`\`csv\n${csvRows.join("\n")}\n\`\`\``
      : `No CSV diff available.`,
  ].join("\n\n");

  const formatCheckbox = (checked: boolean, label: string) =>
    `- [${checked ? "x" : " "}] ${label}`;

  return [
    "## Summary",
    "",
    summaryLines.join(" "),
    "",
    "## Type of change",
    formatCheckbox(true, "Add data rows"),
    formatCheckbox(false, "Update data rows"),
    formatCheckbox(false, "Remove data rows"),
    formatCheckbox(false, "Schema change (requires linked DBIP)"),
    formatCheckbox(false, "Documentation/metadata only"),
    "",
    "## Scope",
    `- **Networks affected**: ${networksAffected}`,
    `- **Categories affected**: ${categoriesAffected}`,
    `- Additional notes (constraints, naming, normalization), additional context / screenshots: ${additionalNotes}`,
    "",
    "## Links",
    "- Related issue(s): N/A",
    "- DB Improvement Proposal (DBIP), if schema-related: N/A",
    "",
    "## Validation checklist",
    formatCheckbox(true, "I followed the Style Guide and Column Definitions"),
    "  - Style Guide: https://github.com/Chain-Love/chain-love/wiki/Style-Guide",
    "  - Column Definitions: https://github.com/Chain-Love/chain-love/wiki",
    formatCheckbox(true, "Rows are placed in the correct folder(s) and CSV(s)"),
    "  - `networks/<chain>/<category>.csv` for chain-scoped entries",
    "  - `providers/<category>.csv` when the provider/service is chain-agnostic or cross-chain",
    formatCheckbox(true, "No duplicate entries (by provider + chain + relevant key columns)"),
    formatCheckbox(true, "CSV formatting: comma-delimited, quote fields as needed, UTF-8, no BOM"),
    formatCheckbox(true, "Values match defined types/enums per Column Definitions"),
    formatCheckbox(true, "No unintended whitespace, trailing commas, or empty lines"),
    "",
    "## Optional",
    "- Rewards address (for data patching rewards): Not provided",
    "- Twitter (X) post link (for +10% of rewards to this PR): Not provided",
  ].join("\n");
}

function buildPullRequestTitle({
  category,
  scope,
  provider,
  network,
  chainFolder,
}: {
  category: SubmissionCategory;
  scope: SubmissionScope;
  provider?: ProviderValues;
  network?: NetworkOverrideValues | NetworkDirectValues;
  chainFolder?: string;
}) {
  const verb =
    scope === "provider"
      ? "Add"
      : scope === "network-reference"
        ? "Extend"
        : "Add";

  const scopeLabel =
    scope === "provider"
      ? "provider entry"
      : scope === "network-reference"
        ? "network override"
        : "network direct entry";

  const providerName = provider?.provider?.trim() || undefined;
  const providerIdentifier =
    providerName ||
    (typeof provider?.slug === "string" ? provider.slug : undefined);

  const chainName =
    (network && "chain" in network && network.chain) ||
    chainFolder ||
    undefined;

  const parts = [
    verb,
    CATEGORY_LABELS[category],
    scopeLabel,
    providerIdentifier ? `for ${providerIdentifier}` : undefined,
    chainName ? `on ${chainName}` : undefined,
  ].filter(Boolean);

  const baseTitle = parts.join(" ");

  return baseTitle;
}

