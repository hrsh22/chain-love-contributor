import type { Endpoints } from "@octokit/types";
import {
  DEFAULT_BASE_BRANCH,
  DEFAULT_UPSTREAM_OWNER,
  DEFAULT_UPSTREAM_REPO,
  FORK_POLL_INTERVAL_MS,
  FORK_POLL_MAX_ATTEMPTS,
} from "./constants";
import type { GitHubClient } from "./octokit";
import type {
  BranchRef,
  FileChange,
  ForkDetails,
  PullRequestOptions,
} from "./types";

type RepoContentResponse =
  Endpoints["GET /repos/{owner}/{repo}/contents/{path}"]["response"];

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const isNotFound = (error: unknown) =>
  Boolean(
    error &&
      typeof error === "object" &&
      "status" in error &&
      (error as { status?: number }).status === 404,
  );

const isMissingReference = (error: unknown) => {
  if (!error || typeof error !== "object") {
    return false;
  }

  const status = (error as { status?: number }).status;
  if (status === 404) {
    return true;
  }

  if (status === 422) {
    const message =
      typeof (error as { message?: unknown }).message === "string"
        ? ((error as { message?: string }).message as string)
        : "";
    return message.toLowerCase().includes("reference does not exist");
  }

  return false;
};

export const getAuthenticatedUserLogin = async (client: GitHubClient) => {
  const { data } = await client.rest.users.getAuthenticated();
  if (!data.login) {
    throw new Error("Unable to determine GitHub username from authentication.");
  }

  return data.login;
};

export const ensureFork = async (
  client: GitHubClient,
  upstreamOwner = DEFAULT_UPSTREAM_OWNER,
  upstreamRepo = DEFAULT_UPSTREAM_REPO,
): Promise<ForkDetails> => {
  const login = await getAuthenticatedUserLogin(client);

  try {
    await client.rest.repos.get({ owner: login, repo: upstreamRepo });
    return { owner: login, repo: upstreamRepo };
  } catch (error) {
    if (!isNotFound(error)) {
      throw error;
    }
  }

  await client.rest.repos.createFork({
    owner: upstreamOwner,
    repo: upstreamRepo,
  });

  for (let attempt = 0; attempt < FORK_POLL_MAX_ATTEMPTS; attempt += 1) {
    try {
      await client.rest.repos.get({ owner: login, repo: upstreamRepo });
      return { owner: login, repo: upstreamRepo };
    } catch (error) {
      if (!isNotFound(error)) {
        throw error;
      }
    }

    await sleep(FORK_POLL_INTERVAL_MS);
  }

  throw new Error(
    `Fork of ${upstreamOwner}/${upstreamRepo} did not appear within the expected timeframe.`,
  );
};

export const getDefaultBranch = async (
  client: GitHubClient,
  owner = DEFAULT_UPSTREAM_OWNER,
  repo = DEFAULT_UPSTREAM_REPO,
) => {
  const { data } = await client.rest.repos.get({ owner, repo });
  return data.default_branch ?? DEFAULT_BASE_BRANCH;
};

export const ensureBranch = async (
  client: GitHubClient,
  {
    sourceOwner = DEFAULT_UPSTREAM_OWNER,
    sourceRepo = DEFAULT_UPSTREAM_REPO,
    forkOwner,
    forkRepo,
    baseBranch = DEFAULT_BASE_BRANCH,
    newBranch,
  }: {
    sourceOwner?: string;
    sourceRepo?: string;
    forkOwner: string;
    forkRepo: string;
    baseBranch?: string;
    newBranch: string;
  },
) => {
  const refName = `heads/${newBranch}`;

  try {
    await client.rest.git.getRef({
      owner: forkOwner,
      repo: forkRepo,
      ref: refName,
    });
    return newBranch;
  } catch (error) {
    if (!isNotFound(error)) {
      throw error;
    }
  }

  const { data: sourceRef } = await client.rest.git.getRef({
    owner: sourceOwner,
    repo: sourceRepo,
    ref: `heads/${baseBranch}`,
  });

  await client.rest.git.createRef({
    owner: forkOwner,
    repo: forkRepo,
    ref: `refs/${refName}`,
    sha: sourceRef.object.sha,
  });

  return newBranch;
};

export const getFileContent = async (
  client: GitHubClient,
  {
    owner,
    repo,
    path,
    ref,
  }: {
    owner: string;
    repo: string;
    path: string;
    ref?: string;
  },
) => {
  const response: RepoContentResponse = await client.rest.repos.getContent({
    owner,
    repo,
    path,
    ref,
  });

  if (!Array.isArray(response.data) && response.data.type === "file") {
    const { content, encoding, sha } = response.data;
    const decoded =
      encoding === "base64"
        ? Buffer.from(content, "base64").toString("utf-8")
        : content;

    return { content: decoded, sha };
  }

  throw new Error(`Expected ${path} to be a file but received directory data.`);
};

export const commitFiles = async (
  client: GitHubClient,
  {
    owner,
    repo,
    branch,
    message,
    files,
  }: {
    owner: string;
    repo: string;
    branch: string;
    message: string;
    files: FileChange[];
  },
) => {
  if (files.length === 0) {
    throw new Error("No files provided for commit.");
  }

  const refName = branch.startsWith("heads/") ? branch : `heads/${branch}`;

  const { data: branchRef } = await client.rest.git.getRef({
    owner,
    repo,
    ref: refName,
  });

  const baseCommitSha = branchRef.object.sha;
  const { data: commit } = await client.rest.git.getCommit({
    owner,
    repo,
    commit_sha: baseCommitSha,
  });

  const tree = await client.rest.git.createTree({
    owner,
    repo,
    base_tree: commit.tree.sha,
    tree: files.map((file) => ({
      path: file.path,
      mode: file.mode ?? "100644",
      type: "blob" as const,
      content: file.content,
    })),
  });

  const newCommit = await client.rest.git.createCommit({
    owner,
    repo,
    message,
    tree: tree.data.sha,
    parents: [baseCommitSha],
  });

  await client.rest.git.updateRef({
    owner,
    repo,
    ref: refName,
    sha: newCommit.data.sha,
    force: false,
  });

  return newCommit.data;
};

export const createPullRequest = async (
  client: GitHubClient,
  {
    upstreamOwner,
    upstreamRepo,
    headOwner,
    headBranch,
    baseBranch,
    title,
    body,
  }: PullRequestOptions,
) => {
  const { data } = await client.rest.pulls.create({
    owner: upstreamOwner,
    repo: upstreamRepo,
    head: `${headOwner}:${headBranch}`,
    base: baseBranch,
    title,
    body,
  });

  return data;
};

export const deleteBranchIfExists = async (
  client: GitHubClient,
  { owner, repo, branch }: BranchRef,
) => {
  const normalizedBranch = branch.replace(/^refs\/heads\//i, "");
  const ref = `heads/${normalizedBranch}`;

  try {
    await client.rest.git.deleteRef({ owner, repo, ref });
  } catch (error) {
    if (!isMissingReference(error)) {
      console.error(
        "[deleteBranchIfExists] Failed to delete ref",
        JSON.stringify({ owner, repo, branch, normalizedBranch, ref }, null, 2),
        error,
      );
      throw error;
    }
  }
};

