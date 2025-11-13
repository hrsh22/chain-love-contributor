import { Octokit } from "@octokit/rest";

export const createOctokit = (token: string) =>
  new Octokit({
    auth: token,
    userAgent: "chain-love-pr-helper",
  });

export type GitHubClient = ReturnType<typeof createOctokit>;


