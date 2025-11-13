import type { Session } from "next-auth";
import type {
  NetworkDirectValues,
  NetworkOverrideValues,
  ProviderValues,
  SubmissionCategory,
  SubmissionScope,
} from "@/lib/validation";

export type SubmissionWizardStep = "intro" | "category" | "details" | "review";

export interface SubmissionWizardData {
  category?: SubmissionCategory;
  scope?: SubmissionScope;
  provider?: ProviderValues;
  network?: NetworkOverrideValues | NetworkDirectValues;
  providerSlug?: string;
  draftName?: string;
  networkFolder?: string;
}

export interface SubmissionWizardProps {
  step: SubmissionWizardStep;
  onStepChange: (next: SubmissionWizardStep) => void;
  data: SubmissionWizardData;
  onDataChange: (updater: SubmissionWizardData) => void;
  session: Session;
  onReset: () => void;
}

