import type { z } from "zod";
import {
  providerSchemas,
  networkOverrideSchemas,
  networkDirectSchemas,
  submissionCategories,
  type SubmissionCategory,
} from "./categories";

export const submissionScopes = [
  "provider",
  "network-reference",
  "network-direct",
] as const;

export type SubmissionScope = (typeof submissionScopes)[number];

export type ProviderValuesMap = {
  [K in SubmissionCategory]: z.infer<(typeof providerSchemas)[K]>;
};

export type NetworkOverrideValuesMap = {
  [K in SubmissionCategory]: z.infer<(typeof networkOverrideSchemas)[K]>;
};

export type NetworkDirectValuesMap = {
  [K in SubmissionCategory]: z.infer<(typeof networkDirectSchemas)[K]>;
};

export type ProviderValues = ProviderValuesMap[SubmissionCategory];
export type NetworkOverrideValues = NetworkOverrideValuesMap[SubmissionCategory];
export type NetworkDirectValues = NetworkDirectValuesMap[SubmissionCategory];

export const submissionCategoryEnum = submissionCategories;


