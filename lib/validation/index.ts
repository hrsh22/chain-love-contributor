import { z } from "zod";
import {
  networkColumnOrder,
  networkDirectSchemas,
  networkOverrideSchemas,
  providerColumnOrder,
  providerSchemas,
  submissionCategories,
  type SubmissionCategory,
} from "./categories";
import { submissionScopes } from "./types";

export { submissionCategories } from "./categories";
export type { SubmissionCategory } from "./categories";
export {
  submissionScopes,
} from "./types";
export type {
  SubmissionScope,
  ProviderValues,
  NetworkOverrideValues,
  NetworkDirectValues,
  ProviderValuesMap,
  NetworkOverrideValuesMap,
  NetworkDirectValuesMap,
} from "./types";
export { actionButtonSchema, type ActionButton } from "./common";
export {
  serializeProviderRow,
  serializeNetworkDirectRow,
  serializeNetworkOverrideRow,
  toCsvLine,
} from "./csv";

export const categoryEnum = z.enum(submissionCategories);
export const scopeEnum = z.enum(submissionScopes);

export function getProviderSchema<C extends SubmissionCategory>(category: C) {
  return providerSchemas[category];
}

export function getNetworkOverrideSchema<C extends SubmissionCategory>(
  category: C,
) {
  return networkOverrideSchemas[category];
}

export function getNetworkDirectSchema<C extends SubmissionCategory>(
  category: C,
) {
  return networkDirectSchemas[category];
}

export const providerSchemaRecord = providerSchemas;
export const networkOverrideSchemaRecord = networkOverrideSchemas;
export const networkDirectSchemaRecord = networkDirectSchemas;

export const providerColumns = providerColumnOrder;
export const networkColumns = networkColumnOrder;

