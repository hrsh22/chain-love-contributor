export interface FileChange {
  path: string;
  content: string;
  mode?: "100644" | "100755";
}

export interface ForkDetails {
  owner: string;
  repo: string;
}

export interface BranchRef {
  owner: string;
  repo: string;
  branch: string;
}

export interface PullRequestOptions {
  upstreamOwner: string;
  upstreamRepo: string;
  headBranch: string;
  headOwner: string;
  baseBranch: string;
  title: string;
  body: string;
}


