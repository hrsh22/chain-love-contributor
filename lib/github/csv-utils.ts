import { providerColumns, networkColumns } from "@/lib/validation";
import type { SubmissionCategory } from "@/lib/validation";

const NEWLINE = "\n";

const getSlugFromRow = (row: string) => row.split(",")[0]?.trim();

const normalizeContent = (content: string) =>
  content.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

export function buildCsvWithRow({
  existingContent,
  category,
  type,
  slug,
  newRow,
}: {
  existingContent: string | null;
  category: SubmissionCategory;
  type: "provider" | "network";
  slug: string;
  newRow: string;
}) {
  const columns =
    type === "provider" ? providerColumns[category] : networkColumns[category];
  const header = columns.join(",");

  const normalized = existingContent ? normalizeContent(existingContent) : "";
  const lines = normalized
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);

  const currentHeader = lines[0] ?? header;
  const dataLines = lines.length > 0 ? lines.slice(1) : [];

  if (dataLines.some((line) => getSlugFromRow(line) === slug)) {
    throw new Error(`Entry with slug "${slug}" already exists.`);
  }

  dataLines.push(newRow);
  dataLines.sort((a, b) => {
    const aSlug = getSlugFromRow(a) ?? "";
    const bSlug = getSlugFromRow(b) ?? "";
    return aSlug.localeCompare(bSlug);
  });

  return [currentHeader, ...dataLines].join(NEWLINE) + NEWLINE;
}


