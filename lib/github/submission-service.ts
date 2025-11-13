import {
  DEFAULT_BASE_BRANCH,
  DEFAULT_UPSTREAM_OWNER,
  DEFAULT_UPSTREAM_REPO,
} from "./constants";
import { createOctokit } from "./octokit";
import {
  commitFiles,
  createPullRequest,
  deleteBranchIfExists,
  ensureBranch,
  ensureFork,
  getDefaultBranch,
  getFileContent,
} from "./operations";
import type { GitHubClient } from "./octokit";
import type { FileChange, PullRequestOptions } from "./types";

export interface SubmissionServiceConfig {
  upstreamOwner?: string;
  upstreamRepo?: string;
  baseBranch?: string;
}

export class GitHubSubmissionService {
  private client: GitHubClient;
  private upstreamOwner: string;
  private upstreamRepo: string;
  private baseBranch: string;

  constructor(
    accessToken: string,
    {
      upstreamOwner = DEFAULT_UPSTREAM_OWNER,
      upstreamRepo = DEFAULT_UPSTREAM_REPO,
      baseBranch = DEFAULT_BASE_BRANCH,
    }: SubmissionServiceConfig = {},
  ) {
    this.client = createOctokit(accessToken);
    this.upstreamOwner = upstreamOwner;
    this.upstreamRepo = upstreamRepo;
    this.baseBranch = baseBranch;
  }

  async ensureFork() {
    return ensureFork(this.client, this.upstreamOwner, this.upstreamRepo);
  }

  async ensureWorkingBranch({
    forkOwner,
    forkRepo,
    branchName,
  }: {
    forkOwner: string;
    forkRepo: string;
    branchName: string;
  }) {
    return ensureBranch(this.client, {
      sourceOwner: this.upstreamOwner,
      sourceRepo: this.upstreamRepo,
      forkOwner,
      forkRepo,
      baseBranch: this.baseBranch,
      newBranch: branchName,
    });
  }

  async deleteBranchIfExists({
    owner,
    repo,
    branch,
  }: {
    owner: string;
    repo: string;
    branch: string;
  }) {
    await deleteBranchIfExists(this.client, { owner, repo, branch });
  }

  async commit({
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
  }) {
    return commitFiles(this.client, {
      owner,
      repo,
      branch,
      message,
      files,
    });
  }

  async createPullRequest({
    headBranch,
    headOwner,
    title,
    body,
    baseBranch,
  }: Omit<PullRequestOptions, "upstreamOwner" | "upstreamRepo"> & {
    baseBranch?: string;
  }) {
    return createPullRequest(this.client, {
      upstreamOwner: this.upstreamOwner,
      upstreamRepo: this.upstreamRepo,
      headOwner,
      headBranch,
      baseBranch: baseBranch ?? this.baseBranch,
      title,
      body,
    });
  }

  async getFileContent({
    owner = this.upstreamOwner,
    repo = this.upstreamRepo,
    path,
    ref,
  }: {
    owner?: string;
    repo?: string;
    path: string;
    ref?: string;
  }) {
    return getFileContent(this.client, {
      owner,
      repo,
      path,
      ref,
    });
  }

  async resolveBaseBranch() {
    const defaultBranch = await getDefaultBranch(
      this.client,
      this.upstreamOwner,
      this.upstreamRepo,
    );

    this.baseBranch = defaultBranch;
    return defaultBranch;
  }
}

