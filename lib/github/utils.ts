const NON_BRANCH_CHARS = /[^a-z0-9/_-]+/gi;

export const slugifyForBranch = (...parts: string[]) =>
  parts
    .join("-")
    .toLowerCase()
    .replace(NON_BRANCH_CHARS, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");


