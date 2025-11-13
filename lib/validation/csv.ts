import type { SubmissionCategory } from "./categories";
import {
  networkArrayFields,
  networkBooleanFields,
  networkColumnOrder,
  providerArrayFields,
  providerBooleanFields,
  providerColumnOrder,
} from "./categories";
import type {
  NetworkDirectValuesMap,
  NetworkOverrideValuesMap,
  ProviderValuesMap,
} from "./types";
import { actionButtonsList, type ActionButton } from "./common";

type ProviderMap = ProviderValuesMap;
type NetworkOverrideMap = NetworkOverrideValuesMap;
type NetworkDirectMap = NetworkDirectValuesMap;

const providerArraySets = Object.fromEntries(
  Object.entries(providerArrayFields).map(([category, fields]) => [
    category,
    new Set(fields),
  ]),
) as Record<SubmissionCategory, Set<string>>;

const networkArraySets = Object.fromEntries(
  Object.entries(networkArrayFields).map(([category, fields]) => [
    category,
    new Set(fields),
  ]),
) as Record<SubmissionCategory, Set<string>>;

const providerBooleanSets = Object.fromEntries(
  Object.entries(providerBooleanFields).map(([category, fields]) => [
    category,
    new Set(fields),
  ]),
) as Record<SubmissionCategory, Set<string>>;

const networkBooleanSets = Object.fromEntries(
  Object.entries(networkBooleanFields).map(([category, fields]) => [
    category,
    new Set(fields),
  ]),
) as Record<SubmissionCategory, Set<string>>;

const ACTION_BUTTON_KEY = "actionButtons";

const formatArrayValue = (value: string[] | null | undefined) => {
  if (!value || value.length === 0) {
    return "";
  }

  const cleaned = value
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);

  if (cleaned.length === 0) {
    return "";
  }

  return JSON.stringify(cleaned);
};

const formatActionButtons = (buttons?: ActionButton[] | null) => {
  if (!buttons || buttons.length === 0) {
    return "";
  }

  const parsed = actionButtonsList.parse(buttons);
  const serialized = parsed.map((button) => `[${button.label}](${button.url})`);
  return serialized.length ? JSON.stringify(serialized) : "";
};

const formatBooleanValue = (value: boolean | null | undefined) => {
  if (value === null || value === undefined) {
    return "";
  }

  return value ? "TRUE" : "FALSE";
};

const formatTextValue = (value: unknown) => {
  if (value === null || value === undefined) {
    return "";
  }

  if (typeof value === "string") {
    return value.trim();
  }

  return `${value}`;
};

type Serializable = Record<string, unknown>;

const serializeRow = (
  columns: readonly string[],
  valueMap: Serializable,
  arraySet: Set<string>,
  booleanSet: Set<string>,
) =>
  columns.map((columnKey) => {
    const value = valueMap[columnKey];

    if (columnKey === ACTION_BUTTON_KEY) {
      return formatActionButtons(value as ActionButton[] | null | undefined);
    }

    if (arraySet.has(columnKey)) {
      return formatArrayValue(value as string[] | null | undefined);
    }

    if (booleanSet.has(columnKey)) {
      return formatBooleanValue(value as boolean | null | undefined);
    }

    return formatTextValue(value);
  });

export const serializeProviderRow = <C extends SubmissionCategory>(
  category: C,
  values: ProviderMap[C],
) =>
  serializeRow(
    providerColumnOrder[category],
    values,
    providerArraySets[category],
    providerBooleanSets[category],
  );

export const serializeNetworkOverrideRow = <C extends SubmissionCategory>(
  category: C,
  values: NetworkOverrideMap[C],
) =>
  serializeRow(
    networkColumnOrder[category],
    values,
    networkArraySets[category],
    networkBooleanSets[category],
  );

export const serializeNetworkDirectRow = <C extends SubmissionCategory>(
  category: C,
  values: NetworkDirectMap[C],
) =>
  serializeRow(
    networkColumnOrder[category],
    values,
    networkArraySets[category],
    networkBooleanSets[category],
  );

const escapeCell = (value: string) => {
  if (value === "") {
    return "";
  }

  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }

  return value;
};

export const toCsvLine = (cells: readonly string[]) =>
  cells.map((cell) => escapeCell(cell)).join(",");

