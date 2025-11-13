"use client";

import { useCallback, useMemo, useState, useEffect, useRef } from "react";
import { useForm, useWatch, type Path, type PathValue, type UseFormReturn } from "react-hook-form";
import type { Session } from "next-auth";
import {
    getNetworkDirectSchema,
    getNetworkOverrideSchema,
    getProviderSchema,
    networkColumns,
    providerColumns,
    serializeNetworkDirectRow,
    serializeNetworkOverrideRow,
    serializeProviderRow,
    submissionCategories,
    submissionScopes,
    toCsvLine,
    type NetworkDirectValues,
    type NetworkOverrideValues,
    type ProviderValues,
    type SubmissionCategory,
    type SubmissionScope
} from "@/lib/validation";
import { networkFieldConfig, providerFieldConfig, type FieldConfig } from "@/lib/validation/field-config";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/utils";
import type { ActionButton } from "@/lib/validation";
import type { SubmissionWizardData, SubmissionWizardProps, SubmissionWizardStep } from "./types";

type WizardStepDefinition = {
    key: SubmissionWizardStep;
    label: string;
    description: string;
};

const STEP_DEFINITIONS: WizardStepDefinition[] = [
    {
        key: "intro",
        label: "Overview",
        description: "Understand provider vs network responsibilities."
    },
    {
        key: "category",
        label: "Category & scope",
        description: "Pick what you are adding and where it belongs."
    },
    {
        key: "details",
        label: "Details",
        description: "Fill out style-guide aligned attributes."
    },
    {
        key: "review",
        label: "Review & export",
        description: "Validate, download CSV diff, and prepare PR."
    }
];

const CATEGORY_META: Record<SubmissionCategory, { title: string; summary: string; icon: string }> = {
    rpc: {
        title: "RPC Providers",
        summary: "Nodes, access plans, SLAs, and per-network overrides for RPC connectivity.",
        icon: "🌐"
    },
    analytics: {
        title: "Analytics",
        summary: "Dashboards, APIs, and data sources for on-chain analytics.",
        icon: "📊"
    },
    bridge: {
        title: "Bridges",
        summary: "Cross-chain liquidity, technology, security models, and SLAs.",
        icon: "🌉"
    },
    devTool: {
        title: "Dev Tools",
        summary: "SDKs, frameworks, and developer productivity suites.",
        icon: "🧰"
    },
    explorer: {
        title: "Explorers",
        summary: "Block explorers, verification tools, and API coverage.",
        icon: "🔎"
    },
    faucet: {
        title: "Faucets",
        summary: "Token tap availability, limits, and access requirements.",
        icon: "🚰"
    },
    indexing: {
        title: "Indexing",
        summary: "Data indexers, SLAs, pricing, and regional availability.",
        icon: "🗂️"
    },
    oracle: {
        title: "Oracles",
        summary: "Data feeds, decentralization models, and economic security guarantees.",
        icon: "📡"
    },
    wallet: {
        title: "Wallets",
        summary: "Custody model, platform support, security flags, and features.",
        icon: "👛"
    }
};

const SCOPE_META: Record<SubmissionScope, { title: string; description: string; helper: string }> = {
    provider: {
        title: "Provider entry",
        description: "Adds a reusable base row under providers/<category>.csv.",
        helper: "Use this when information should be shared across multiple networks and reused elsewhere."
    },
    "network-reference": {
        title: "Network entry (referencing provider)",
        description: "Adds or updates providers/<category>.csv and networks/<chain>/<category>.csv with overrides.",
        helper: "Creates a canonical provider row and references it from a specific chain, inheriting defaults."
    },
    "network-direct": {
        title: "Network-only entry",
        description: "Adds directly to networks/<chain>/<category>.csv without creating a provider row.",
        helper: "Use for chain-specific entries that do not apply elsewhere (e.g., unique faucets or explorers)."
    }
};

export function SubmissionWizard({ step, onStepChange, data, onDataChange, session, onReset }: SubmissionWizardProps) {
    const [submissionSummary, setSubmissionSummary] = useState<SubmissionSummary | null>(null);

    const goTo = useCallback(
        (next: SubmissionWizardStep) => {
            onStepChange(next);
        },
        [onStepChange]
    );

    const updateData = useCallback(
        (next: Partial<typeof data>) => {
            onDataChange({ ...data, ...next });
        },
        [data, onDataChange]
    );

    const handleReset = useCallback(() => {
        setSubmissionSummary(null);
        onReset();
    }, [onReset]);

    const stepIndex = STEP_DEFINITIONS.findIndex((item) => item.key === step);

    return (
        <section className="mt-12">
            <WizardStepper currentIndex={stepIndex} steps={STEP_DEFINITIONS} />

            <div className="mt-10">
                {step === "intro" && <IntroStep onContinue={() => goTo("category")} />}
                {step === "category" && (
                    <CategoryStep
                        data={data}
                        onCancel={() => goTo("intro")}
                        onContinue={(category, scope, networkFolder) => {
                            updateData({ category, scope, networkFolder });
                            goTo("details");
                        }}
                    />
                )}
                {step === "details" && data.category && data.scope && (
                    <DetailsStep
                        category={data.category}
                        scope={data.scope}
                        initialProvider={data.provider}
                        initialNetwork={data.network}
                        networkFolder={data.networkFolder}
                        onBack={() => goTo("category")}
                        onComplete={({ provider, network, providerSlug, summary }) => {
                            updateData({
                                provider,
                                network,
                                providerSlug
                            });
                            setSubmissionSummary(summary);
                            goTo("review");
                        }}
                    />
                )}
                {step === "review" && data.category && data.scope && (
                    <ReviewStep
                        category={data.category}
                        scope={data.scope}
                        provider={data.provider}
                        network={data.network}
                        networkFolder={data.networkFolder}
                        summary={submissionSummary}
                        session={session}
                        onBack={() => goTo("details")}
                        onRestart={() => {
                            // Keep existing provider and network data so form is pre-filled
                            setSubmissionSummary(null);
                            goTo("details");
                        }}
                        onReset={handleReset}
                    />
                )}
            </div>
        </section>
    );
}

function WizardStepper({ currentIndex, steps }: { currentIndex: number; steps: WizardStepDefinition[] }) {
    return (
        <ol className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-6">
            {steps.map((step, index) => {
                const isActive = index === currentIndex;
                const isComplete = index < currentIndex;

                // Color mapping for each step
                const getStepBgColor = () => {
                    if (isActive || isComplete) {
                        if (index === 0) return "bg-[#4ECDC4]"; // Intro/Overview - Cyan
                        if (index === 1) return "bg-[#FFE66D]"; // Category - Yellow
                        if (index === 2) return "bg-[#FF6B9D]"; // Details - Pink
                        if (index === 3) return "bg-[#95E1D3]"; // Review - Green
                    }
                    return "bg-white";
                };

                const getNumberBgColor = () => {
                    if (isActive || isComplete) {
                        if (index === 0) return "bg-[#95E1D3]"; // Intro/Overview
                        if (index === 1) return "bg-[#FF6B35]"; // Category
                        if (index === 2) return "bg-[#FF6B35]"; // Details
                        if (index === 3) return "bg-[#4ECDC4]"; // Review
                    }
                    return "bg-[#F7F7F7]";
                };

                return (
                    <li
                        key={step.key}
                        className={cn(
                            "flex flex-1 items-center gap-3 border-4 border-black p-4 shadow-[6px_6px_0px_0px_#000000] transition-all",
                            getStepBgColor(),
                            isActive && "shadow-[8px_8px_0px_0px_#000000]"
                        )}>
                        <span
                            className={cn(
                                "flex h-10 w-10 items-center justify-center border-4 border-black text-sm font-black text-black",
                                getNumberBgColor()
                            )}>
                            {index + 1}
                        </span>
                        <div className="flex flex-col">
                            <span className="text-sm font-black uppercase tracking-wider text-black">{step.label}</span>
                            <span className="text-xs font-semibold text-black">{step.description}</span>
                        </div>
                    </li>
                );
            })}
        </ol>
    );
}

function IntroStep({ onContinue }: { onContinue: () => void }) {
    return (
        <div className="grid gap-10 border-4 border-black bg-white p-10 shadow-[12px_12px_0px_0px_#000000]">
            <div className="max-w-4xl space-y-4">
                <h2 className="text-3xl font-black text-black md:text-4xl">Providers first, networks build on top</h2>
                <p className="text-sm font-semibold leading-relaxed text-black md:text-base">
                    Chain.Love separates reusable provider definitions from chain-specific overrides. Start by cataloguing canonical provider features
                    (pricing, regions, security) inside{" "}
                    <code className="border-2 border-black bg-[#FFE66D] px-2 py-1 text-xs font-bold">providers/&lt;category&gt;.csv</code>. Next,
                    reference that provider from a{" "}
                    <code className="border-2 border-black bg-[#FFE66D] px-2 py-1 text-xs font-bold">
                        networks/&lt;chain&gt;/&lt;category&gt;.csv
                    </code>{" "}
                    entry when availability or terms differ per network. Leave cells blank to inherit defaults; fill values only when deviating from
                    the provider.
                </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                <Callout
                    title="Provider Entry Checklist"
                    points={[
                        "Slug uses lowercase kebab-case and remains unique per file.",
                        "Boolean fields are uppercase TRUE / FALSE.",
                        "JSON array columns contain valid JSON (helper handles this).",
                        "Action buttons limited to 2 entries (Docs, Website, Buy, etc.)."
                    ]}
                />
                <Callout
                    title="Network Override Checklist"
                    points={[
                        "Use !provider:<slug> to reference the provider row.",
                        "Leave cells empty to inherit provider defaults.",
                        "Override only network-specific data (pricing, SLAs, regions).",
                        "Ensure slug remains unique inside the network CSV."
                    ]}
                />
            </div>

            <div>
                <Button size="lg" className="w-fit" onClick={onContinue}>
                    Start new submission
                </Button>
            </div>
        </div>
    );
}

function Callout({ title, points }: { title: string; points: string[] }) {
    return (
        <div className="h-full border-4 border-black bg-[#4ECDC4] p-6 shadow-[6px_6px_0px_0px_#000000]">
            <h3 className="text-lg font-black text-black">{title}</h3>
            <ul className="mt-4 space-y-2 text-sm font-bold text-black">
                {points.map((point) => (
                    <li key={point} className="flex items-start gap-2">
                        <span className="mt-1.5 h-2 w-2 bg-[#FF6B35] border-2 border-black" />
                        <span>{point}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function CategoryStep({
    data,
    onCancel,
    onContinue
}: {
    data: SubmissionWizardData;
    onCancel: () => void;
    onContinue: (category: SubmissionCategory, scope: SubmissionScope, networkFolder?: string) => void;
}) {
    const [selectedCategory, setSelectedCategory] = useState<SubmissionCategory | null>(data.category ?? null);
    const [selectedScope, setSelectedScope] = useState<SubmissionScope | null>(data.scope ?? null);
    const [networkFolder, setNetworkFolder] = useState<string>(data.networkFolder ?? "");

    const scopeNeedsNetworkFolder = selectedScope === "network-reference" || selectedScope === "network-direct";

    const canContinue = Boolean(selectedCategory && selectedScope && (!scopeNeedsNetworkFolder || networkFolder.trim().length > 0));

    return (
        <div className="grid gap-8">
            <div className="grid gap-4">
                <h2 className="text-2xl font-black text-black md:text-3xl">Select category</h2>
                <p className="text-sm font-semibold text-black">
                    Choose the service category you want to contribute. Each category exposes a tailored form based on the Chain.Love data model.
                </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {submissionCategories.map((category) => {
                    const meta = CATEGORY_META[category];
                    const active = category === selectedCategory;
                    return (
                        <button
                            key={category}
                            type="button"
                            onClick={() => setSelectedCategory(category)}
                            className={cn(
                                "flex h-full flex-col gap-3 border-4 border-black bg-white p-6 text-left shadow-[6px_6px_0px_0px_#000000] transition-all hover:shadow-[10px_10px_0px_0px_#000000] hover:-translate-x-1 hover:-translate-y-1 active:translate-x-0 active:translate-y-0 active:shadow-[3px_3px_0px_0px_#000000] cursor-pointer",
                                active ? "bg-[#FFE66D] shadow-[8px_8px_0px_0px_#000000]" : ""
                            )}>
                            <span className="text-3xl">{meta.icon}</span>
                            <div className="space-y-2">
                                <h3 className="text-lg font-black text-black">{meta.title}</h3>
                                <p className="text-sm font-semibold text-black">{meta.summary}</p>
                            </div>
                        </button>
                    );
                })}
            </div>

            <div className="grid gap-4">
                <h3 className="text-lg font-black text-black md:text-xl">How will this data be stored?</h3>
                <div className="grid gap-4 md:grid-cols-3">
                    {submissionScopes.map((scope) => {
                        const meta = SCOPE_META[scope];
                        const active = scope === selectedScope;
                        return (
                            <button
                                key={scope}
                                type="button"
                                onClick={() => setSelectedScope(scope)}
                                className={cn(
                                    "flex h-full flex-col gap-3 border-4 border-black bg-white p-5 text-left shadow-[6px_6px_0px_0px_#000000] transition-all hover:shadow-[10px_10px_0px_0px_#000000] hover:-translate-x-1 hover:-translate-y-1 active:translate-x-0 active:translate-y-0 active:shadow-[3px_3px_0px_0px_#000000] cursor-pointer",
                                    active ? "bg-[#FFE66D] shadow-[8px_8px_0px_0px_#000000]" : ""
                                )}>
                                <div>
                                    <h4 className="text-base font-black text-black">{meta.title}</h4>
                                    <p className="mt-1 text-sm font-semibold text-black">{meta.description}</p>
                                </div>
                                <p className="text-xs font-bold text-[#FF6B35]">{meta.helper}</p>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="space-y-6">
                {scopeNeedsNetworkFolder && (
                    <div className="border-4 border-black bg-[#95E1D3] p-6 shadow-[6px_6px_0px_0px_#000000]">
                        <Label className="mb-2 block text-sm">Network folder name</Label>
                        <Input
                            value={networkFolder}
                            onChange={(event) => setNetworkFolder(event.target.value)}
                            placeholder="e.g. base, polygon, optimism"
                        />
                        <p className="mt-2 text-xs font-semibold text-black">
                            Matches the folder under <code className="border-2 border-black bg-[#FFE66D] px-1 font-bold">networks/</code>. The CSV
                            file (e.g. rpc.csv) will be updated inside this folder.
                        </p>
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="ghost" onClick={onCancel}>
                        Back
                    </Button>
                    <Button
                        className="px-6 py-2"
                        disabled={!canContinue}
                        onClick={() => {
                            if (selectedCategory && selectedScope) {
                                onContinue(selectedCategory, selectedScope, scopeNeedsNetworkFolder ? networkFolder.trim() : undefined);
                            }
                        }}>
                        Continue
                    </Button>
                </div>
            </div>
        </div>
    );
}

interface DetailsStepProps {
    category: SubmissionCategory;
    scope: SubmissionScope;
    initialProvider?: ProviderValues;
    initialNetwork?: NetworkOverrideValues | NetworkDirectValues;
    networkFolder?: string;
    onBack: () => void;
    onComplete: (result: {
        provider?: ProviderValues;
        network?: NetworkOverrideValues | NetworkDirectValues;
        providerSlug?: string;
        summary: SubmissionSummary;
    }) => void;
}

interface SubmissionSummary {
    providerRow?: string[];
    providerCsv?: string;
    networkRow?: string[];
    networkCsv?: string;
}

type ProviderFormMode = "provider";
type NetworkFormMode = "network-override" | "network-direct";

type ProviderFormInputs = Record<string, string | boolean | string[] | ActionButton[]>;
type NetworkFormInputs = Record<string, string | boolean | null | string[] | ActionButton[]>;

function DetailsStep({ category, scope, initialProvider, initialNetwork, networkFolder, onBack, onComplete }: DetailsStepProps) {
    const providerFields = providerFieldConfig[category];
    const networkFields = networkFieldConfig[category];

    const slugTouchedRef = useRef(false);

    const providerDefaultValues = useMemo(
        () => buildProviderDefaults(providerFields, initialProvider as ProviderValues | undefined),
        [providerFields, initialProvider]
    );

    const networkDefaultValues = useMemo(
        () => buildNetworkDefaults(networkFields, scope === "network-reference" ? "network-override" : "network-direct", initialNetwork),
        [networkFields, scope, initialNetwork]
    );

    const providerForm = useForm<ProviderFormInputs>({
        defaultValues: providerDefaultValues,
        mode: "onBlur"
    });

    const networkForm = useForm<NetworkFormInputs>({
        defaultValues: networkDefaultValues,
        mode: "onBlur"
    });

    // Reset forms when initial values change (e.g., when navigating back from review)
    useEffect(() => {
        providerForm.reset(providerDefaultValues);
    }, [providerForm, providerDefaultValues]);

    useEffect(() => {
        networkForm.reset(networkDefaultValues);
    }, [networkForm, networkDefaultValues]);

    const [watchSlug, watchProvider, watchPlan] = useWatch({
        control: providerForm.control,
        name: ["slug", "provider", "plan"]
    }) as [unknown, unknown, unknown];
    const slugValue = watchSlug?.toString()?.trim() ?? "";
    const providerNameValue = watchProvider?.toString()?.trim() ?? "";
    const providerPlanValue = watchPlan?.toString()?.trim() ?? "";

    useEffect(() => {
        if (slugTouchedRef.current) return;
        if (!providerNameValue) return;
        const planSuffix = providerPlanValue ? `-${providerPlanValue}` : "";
        const generated = slugify(providerNameValue + planSuffix);
        if (generated) {
            providerForm.setValue("slug", generated, { shouldDirty: true });
        }
    }, [providerNameValue, providerPlanValue, providerForm]);

    useEffect(() => {
        if (scope !== "network-reference") return;
        if (!slugValue) return;
        const refValue = `!provider:${slugValue}`;
        if (networkForm.getFieldState("provider").isDirty) return;
        networkForm.setValue("provider", refValue);
    }, [scope, slugValue, networkForm]);

    const handleSubmit = async () => {
        try {
            let providerValues: ProviderValues | undefined;
            let networkValues: NetworkOverrideValues | NetworkDirectValues | undefined;

            if (scope !== "network-direct") {
                const rawProvider = providerForm.getValues();
                const readyProvider = transformProviderInput(rawProvider, providerFields);
                const parsedProvider = getProviderSchema(category).parse(readyProvider);
                providerValues = parsedProvider;
            }

            if (scope !== "provider") {
                const rawNetwork = networkForm.getValues();
                const readyNetwork = transformNetworkInput(
                    rawNetwork,
                    networkFields,
                    scope === "network-reference" ? "network-override" : "network-direct"
                );
                const parsedNetwork =
                    scope === "network-reference"
                        ? getNetworkOverrideSchema(category).parse(readyNetwork)
                        : getNetworkDirectSchema(category).parse(readyNetwork);

                networkValues = parsedNetwork;
            }

            const summary = buildSubmissionSummary({
                category,
                scope,
                provider: providerValues,
                network: networkValues
            });

            onComplete({
                provider: providerValues,
                network: networkValues,
                providerSlug: providerValues?.slug ?? slugValue,
                summary
            });
        } catch (error) {
            if (error instanceof Error) {
                console.error(error.message);
            }
        }
    };

    return (
        <div className="grid gap-10">
            <div className="border-4 border-black bg-white p-8 shadow-[12px_12px_0px_0px_#000000]">
                <header className="flex flex-col gap-2">
                    <span className="text-xs font-black uppercase tracking-[0.3em] text-[#FF6B35]">Step 3 &bull; Details</span>
                    <h2 className="text-2xl font-black text-black md:text-3xl">Populate the {CATEGORY_META[category].title.toLowerCase()} entry</h2>
                    <p className="text-sm font-semibold text-black">
                        Fields marked as required must be provided. Arrays accept one value per line and action buttons support up to two entries.
                    </p>
                </header>

                <div className="mt-8 space-y-12">
                    {scope !== "network-direct" && (
                        <section className="space-y-6">
                            <SectionHeader
                                title="Provider definition"
                                description="Canonical information reused across networks. This data lands in providers/<category>.csv."
                            />
                            <FormGrid
                                fields={providerFields}
                                form={providerForm}
                                mode="provider"
                                onSlugBlur={() => {
                                    slugTouchedRef.current = true;
                                }}
                            />
                        </section>
                    )}

                    {scope !== "provider" && (
                        <section className="space-y-6">
                            <SectionHeader
                                title="Network-specific details"
                                description={
                                    scope === "network-reference"
                                        ? "Overrides for a specific chain. Leave fields blank to inherit from the provider row."
                                        : "Direct entry into the network CSV (no provider inheritance)."
                                }
                            />
                            {networkFolder && (
                                <p className="text-xs font-semibold text-black">
                                    File path:{" "}
                                    <code className="border-2 border-black bg-[#FFE66D] px-1 font-bold">
                                        networks/{networkFolder}/{category}.csv
                                    </code>
                                </p>
                            )}
                            <FormGrid
                                fields={networkFields}
                                form={networkForm}
                                mode={scope === "network-reference" ? "network-override" : "network-direct"}
                                providerSlug={slugValue}
                            />
                        </section>
                    )}
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
                <Button variant="ghost" onClick={onBack}>
                    Back
                </Button>
                <Button className="px-6 py-2" onClick={handleSubmit}>
                    Review submission
                </Button>
            </div>
        </div>
    );
}

function SectionHeader({ title, description }: { title: string; description: string }) {
    return (
        <div>
            <h3 className="text-xl font-black text-black md:text-2xl">{title}</h3>
            <p className="mt-1 text-sm font-semibold text-black">{description}</p>
        </div>
    );
}

interface ReviewStepProps {
    category: SubmissionCategory;
    scope: SubmissionScope;
    provider?: ProviderValues;
    network?: NetworkOverrideValues | NetworkDirectValues;
    networkFolder?: string;
    summary: SubmissionSummary | null;
    session: Session;
    onBack: () => void;
    onRestart: () => void;
    onReset: () => void;
}

function ReviewStep({ category, scope, provider, network, networkFolder, summary, session, onBack, onRestart, onReset }: ReviewStepProps) {
    const chainLabel =
        network && typeof (network as { chain?: string }).chain === "string" ? ((network as { chain?: string }).chain as string) : "<chain>";
    const actorName =
        (session as unknown as { githubLogin?: string }).githubLogin ??
        session.user?.name ??
        session.user?.email ??
        session.user?.image ??
        "your GitHub account";
    const [submissionResult, setSubmissionResult] = useState<
        | { state: "idle" }
        | { state: "loading" }
        | { state: "success"; prUrl: string; number: number; branch: string }
        | { state: "error"; message: string }
    >({ state: "idle" });

    const isSubmitting = submissionResult.state === "loading";
    const isSuccess = submissionResult.state === "success";
    const canSubmit = submissionResult.state === "idle" || submissionResult.state === "error";

    const handleStartOver = () => {
        setSubmissionResult({ state: "idle" });
        onReset();
    };

    const handleSubmit = async () => {
        if (isSubmitting || isSuccess) return;
        setSubmissionResult({ state: "loading" });

        try {
            const payload: Record<string, unknown> = {
                category,
                scope,
                chainFolder: networkFolder
            };

            if (provider) {
                payload.provider = provider;
            }

            if (network) {
                payload.network = network;
            }

            const response = await fetch("/api/submissions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(typeof data?.error === "string" ? data.error : "Failed to create pull request.");
            }

            setSubmissionResult({
                state: "success",
                prUrl: data.pullRequestUrl,
                number: data.number,
                branch: data.branch
            });
        } catch (error) {
            const message = error instanceof Error ? error.message : "Unexpected error occurred.";
            setSubmissionResult({ state: "error", message });
        }
    };

    return (
        <div className="space-y-10 w-full">
            <div className="w-full border-4 border-black bg-white p-8 shadow-[12px_12px_0px_0px_#000000]">
                <header className="flex flex-col gap-2">
                    <span className="text-xs font-black uppercase tracking-[0.3em] text-[#FF6B35]">Step 4 &bull; Review</span>
                    <h2 className="text-2xl font-black text-black md:text-3xl">Validate your submission</h2>
                    <p className="text-sm font-semibold text-black">
                        Ensure the generated CSV rows match expectations. You can copy the ready-to-commit lines or proceed with automated PR creation
                        in the next step.
                    </p>
                    <p className="text-xs font-semibold text-black">
                        Pull request will be opened as <span className="font-black text-[#FF6B35]">{actorName}</span>.
                    </p>
                    <p className="text-xs font-semibold text-black">
                        Submission flow: <span className="font-black text-[#FF6B35]">{SCOPE_META[scope].title}</span>.
                    </p>
                    {networkFolder && (
                        <p className="text-xs font-semibold text-black">
                            Target network folder:{" "}
                            <code className="border-2 border-black bg-[#FFE66D] px-1 font-bold">
                                networks/{networkFolder}/{category}.csv
                            </code>
                        </p>
                    )}
                </header>

                <div className="mt-6 grid gap-8 w-full min-w-0">
                    {provider && summary?.providerRow && (
                        <div className="min-w-0">
                            <ReviewCard
                                title="Provider Entry"
                                filepath={`providers/${category}.csv`}
                                csvLine={summary.providerRow}
                                columns={providerColumns[category]}
                            />
                        </div>
                    )}

                    {network && summary?.networkRow && (
                        <div className="min-w-0">
                            <ReviewCard
                                title="Network Entry"
                                filepath={`networks/${chainLabel}/${category}.csv`}
                                csvLine={summary.networkRow}
                                columns={networkColumns[category]}
                            />
                        </div>
                    )}

                    <div className="border-4 border-black bg-[#FFE66D] p-6 shadow-[6px_6px_0px_0px_#000000]">
                        <p className="font-black uppercase tracking-wide text-black">What happens next?</p>
                        <ul className="mt-3 space-y-2 text-sm font-bold text-black">
                            <li>1. On submit, we fork Chain.Love (if needed), create a branch, add the CSV changes above, and open a PR.</li>
                            <li>2. You will receive the PR link.</li>
                            <li>3. Keep this data handy if maintainers ask for context or adjustments.</li>
                        </ul>
                    </div>
                    {submissionResult.state === "error" && (
                        <div className="border-4 border-black bg-[#FF0000] p-4 text-sm font-bold text-black shadow-[4px_4px_0px_0px_#000000]">
                            Submission failed: {submissionResult.message}
                        </div>
                    )}
                    {submissionResult.state === "success" && (
                        <div className="border-4 border-black bg-[#95E1D3] p-4 text-sm font-bold text-black shadow-[4px_4px_0px_0px_#000000]">
                            <p className="font-black text-black">Pull request created successfully!</p>
                            <p className="mt-1 font-semibold">
                                Branch <code className="border-2 border-black bg-[#FFE66D] px-1 font-bold">{submissionResult.branch}</code> &mdash;
                                <a
                                    href={submissionResult.prUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[#FF6B35] underline decoration-4 underline-offset-2 hover:text-black cursor-pointer">
                                    View PR #{submissionResult.number}
                                </a>
                            </p>
                        </div>
                    )}
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
                <Button variant="ghost" onClick={onBack}>
                    Back
                </Button>
                <Button className="px-6 py-2" onClick={handleSubmit} disabled={!canSubmit || isSubmitting}>
                    {isSubmitting ? "Creating PR..." : isSuccess ? "PR Created" : "Create Pull Request"}
                </Button>
                <Button variant="outline" onClick={onRestart} disabled={isSubmitting}>
                    Edit details
                </Button>
                {isSuccess && (
                    <Button type="button" variant="accent" onClick={handleStartOver}>
                        Start another submission
                    </Button>
                )}
            </div>
        </div>
    );
}

interface ReviewCardProps {
    title: string;
    filepath: string;
    csvLine: string[];
    columns: string[];
}

function ReviewCard({ title, filepath, csvLine, columns }: ReviewCardProps) {
    const [viewMode, setViewMode] = useState<"csv" | "table">("table");

    return (
        <div className="w-full min-w-0 space-y-3 border-4 border-black bg-white p-6 shadow-[6px_6px_0px_0px_#000000]">
            <div className="flex flex-col gap-1">
                <h3 className="text-lg font-black text-black">{title}</h3>
                <p className="text-xs font-black uppercase tracking-[0.2em] text-black">{filepath}</p>
            </div>

            {/* View Toggle */}
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    className={cn(
                        "px-4 py-2 text-xs font-black uppercase tracking-wider border-2 border-black transition-all cursor-pointer",
                        viewMode === "table" ? "bg-[#FF6B35] text-black shadow-[2px_2px_0px_0px_#000000]" : "bg-white text-black hover:bg-[#FFE66D]"
                    )}>
                    Table View
                </button>
                <button
                    type="button"
                    onClick={() => setViewMode("csv")}
                    className={cn(
                        "px-4 py-2 text-xs font-black uppercase tracking-wider border-2 border-black transition-all cursor-pointer",
                        viewMode === "csv" ? "bg-[#FF6B35] text-black shadow-[2px_2px_0px_0px_#000000]" : "bg-white text-black hover:bg-[#FFE66D]"
                    )}>
                    CSV View
                </button>
            </div>

            {/* Table View */}
            {viewMode === "table" && (
                <div className="w-full min-w-0 overflow-x-auto border-4 border-black bg-white shadow-[4px_4px_0px_0px_#000000]">
                    <table className="border-collapse" style={{ minWidth: "max-content" }}>
                        <thead>
                            <tr className="bg-[#FFE66D]">
                                {columns.map((column, index) => (
                                    <th
                                        key={index}
                                        className="border-2 border-black px-4 py-3 text-left text-xs font-black uppercase tracking-wider text-black whitespace-nowrap">
                                        {column}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            <tr className="bg-white hover:bg-[#F7F7F7] transition-colors">
                                {csvLine.map((cell, index) => (
                                    <td key={index} className="border-2 border-black px-4 py-3 text-sm font-semibold text-black whitespace-nowrap">
                                        {cell || <span className="text-[#666666] italic">(empty)</span>}
                                    </td>
                                ))}
                            </tr>
                        </tbody>
                    </table>
                </div>
            )}

            {/* CSV View */}
            {viewMode === "csv" && (
                <div className="w-full min-w-0 overflow-x-auto border-4 border-black bg-[#F7F7F7] p-4 font-mono text-xs font-bold text-black shadow-[4px_4px_0px_0px_#000000]">
                    <div className="mb-2 text-[#FF6B35] whitespace-nowrap" style={{ minWidth: "max-content" }}>
                        {columns.join(",")}
                    </div>
                    <div className="text-black whitespace-nowrap" style={{ minWidth: "max-content" }}>
                        {csvLine.join(",")}
                    </div>
                </div>
            )}
        </div>
    );
}

interface FormGridProps<TValues extends Record<string, unknown>> {
    fields: FieldConfig[];
    form: UseFormReturn<TValues>;
    mode: ProviderFormMode | NetworkFormMode;
    providerSlug?: string;
    onSlugBlur?: () => void;
}

function FormGrid<TValues extends Record<string, unknown>>({ fields, form, mode, providerSlug, onSlugBlur }: FormGridProps<TValues>) {
    const groups = useMemo(() => {
        const map = new Map<string, FieldConfig[]>();
        for (const field of fields) {
            const group = field.group ?? "General";
            const list = map.get(group) ?? [];
            list.push(field);
            map.set(group, list);
        }
        return Array.from(map.entries());
    }, [fields]);

    return (
        <div className="space-y-8">
            {groups.map(([groupName, groupFields]) => (
                <div key={groupName} className="space-y-4">
                    <h4 className="text-xs font-black uppercase tracking-[0.3em] text-black border-b-4 border-black pb-2">{groupName}</h4>
                    <div className="grid gap-4 md:grid-cols-2">
                        {groupFields.map((field) => (
                            <FieldControl key={field.key} field={field} form={form} mode={mode} providerSlug={providerSlug} onSlugBlur={onSlugBlur} />
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}

interface FieldControlProps<TValues extends Record<string, unknown>> {
    field: FieldConfig;
    form: UseFormReturn<TValues>;
    mode: ProviderFormMode | NetworkFormMode;
    providerSlug?: string;
    onSlugBlur?: () => void;
}

function FieldControl<TValues extends Record<string, unknown>>({ field, form, mode, providerSlug, onSlugBlur }: FieldControlProps<TValues>) {
    const { register, setValue, watch } = form;
    const fieldPath = field.key as Path<TValues>;
    const value = watch(fieldPath);

    useEffect(() => {
        register(fieldPath as Path<TValues>);
    }, [register, fieldPath]);

    const isOverride = mode === "network-override";
    const disableManualProvider = isOverride && field.key === "provider" && (providerSlug ?? "").length > 0;

    let input: React.ReactNode = null;

    if (field.type === "boolean") {
        if (isOverride) {
            input = (
                <TriStateToggle
                    value={value as boolean | null}
                    onChange={(next) =>
                        setValue(fieldPath, next as PathValue<TValues, typeof fieldPath>, {
                            shouldDirty: true,
                            shouldTouch: true
                        })
                    }
                />
            );
        } else {
            input = (
                <Toggle
                    pressed={Boolean(value)}
                    onPressedChange={(next) =>
                        setValue(fieldPath, next as PathValue<TValues, typeof fieldPath>, {
                            shouldDirty: true,
                            shouldTouch: true
                        })
                    }
                />
            );
        }
    } else if (field.type === "list") {
        const listValue = Array.isArray(value) ? (value as string[]) : value === null ? null : [];
        input = (
            <StringListEditor
                value={listValue}
                allowNull={isOverride}
                placeholder={field.placeholder}
                onChange={(next) =>
                    setValue(fieldPath, next as PathValue<TValues, typeof fieldPath>, {
                        shouldDirty: true,
                        shouldTouch: true
                    })
                }
            />
        );
    } else if (field.type === "textarea") {
        input = <Textarea {...register(fieldPath)} rows={4} />;
    } else if (field.type === "select" && field.options) {
        input = (
            <select
                className="w-full border-4 border-black bg-white px-4 py-3 text-sm font-semibold text-black shadow-[4px_4px_0px_0px_#000000] focus-visible:outline-none focus-visible:shadow-[6px_6px_0px_0px_#000000] focus-visible:-translate-x-0.5 focus-visible:-translate-y-0.5 focus-visible:border-[#FF6B35]"
                {...register(fieldPath)}>
                <option value="">Select an option</option>
                {field.options.map((option) => (
                    <option key={option.value} value={option.value}>
                        {option.label}
                    </option>
                ))}
            </select>
        );
    } else if (field.type === "actionButtons") {
        input = (
            <ActionButtonsEditor
                value={Array.isArray(value) ? (value as ActionButton[]) : []}
                onChange={(next) =>
                    setValue(fieldPath, next as PathValue<TValues, typeof fieldPath>, {
                        shouldDirty: true,
                        shouldTouch: true
                    })
                }
            />
        );
    } else {
        input = (
            <Input
                {...register(fieldPath)}
                readOnly={disableManualProvider || field.readOnly}
                onBlur={
                    field.key === "slug"
                        ? () => {
                              onSlugBlur?.();
                          }
                        : undefined
                }
                placeholder={field.placeholder}
            />
        );
    }

    return (
        <div className="space-y-2">
            <Label className="text-sm">{field.label}</Label>
            {input}
            <FieldHint field={field} mode={mode} />
            {disableManualProvider && providerSlug && (
                <p className="text-xs font-bold text-[#FF6B35]">
                    Automatically referencing provider slug <code className="border-2 border-black bg-[#FFE66D] px-1 font-bold">{providerSlug}</code>
                </p>
            )}
        </div>
    );
}

function FieldHint({ field, mode }: { field: FieldConfig; mode: ProviderFormMode | NetworkFormMode }) {
    if (field.description) {
        return <p className="text-xs font-semibold text-black">{field.description}</p>;
    }

    if (mode === "network-override" && field.inheritHint && field.type !== "boolean") {
        return <p className="text-xs font-semibold text-black">Leave blank to inherit the provider default.</p>;
    }

    return null;
}

function TriStateToggle({ value, onChange }: { value: boolean | null; onChange: (next: boolean | null) => void }) {
    return (
        <div className="inline-flex items-center gap-2 border-4 border-black bg-white p-1 shadow-[4px_4px_0px_0px_#000000]">
            <SegmentButton active={value === null} onClick={() => onChange(null)}>
                Inherit
            </SegmentButton>
            <SegmentButton active={value === true} onClick={() => onChange(true)}>
                TRUE
            </SegmentButton>
            <SegmentButton active={value === false} onClick={() => onChange(false)}>
                FALSE
            </SegmentButton>
        </div>
    );
}

function SegmentButton({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                "px-3 py-1 text-xs font-black uppercase tracking-wider transition-all border-2 border-black cursor-pointer",
                active ? "bg-[#FF6B35] text-black shadow-[2px_2px_0px_0px_#000000]" : "bg-white text-black hover:bg-[#FFE66D]"
            )}>
            {children}
        </button>
    );
}

interface ActionButtonsEditorProps {
    value: ActionButton[];
    onChange: (next: ActionButton[]) => void;
}

interface StringListEditorProps {
    value: string[] | null | undefined;
    onChange: (next: string[] | null) => void;
    allowNull?: boolean;
    placeholder?: string;
}

function StringListEditor({ value, onChange, allowNull = false, placeholder }: StringListEditorProps) {
    const entries = Array.isArray(value) ? value : [];
    const isInherited = allowNull && value === null;

    const toggleInherit = () => {
        if (!allowNull) return;
        if (isInherited) {
            onChange([]);
        } else {
            onChange(null);
        }
    };

    const updateEntry = (index: number, val: string) => {
        const next = [...entries];
        next[index] = val;
        onChange(next);
    };

    const removeEntry = (index: number) => {
        const next = entries.filter((_, idx) => idx !== index);
        onChange(next);
    };

    const addEntry = () => {
        onChange([...entries, ""]);
    };

    return (
        <div className="space-y-3">
            {allowNull && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={toggleInherit}
                    className={cn(
                        "border-2 border-black text-xs font-bold uppercase tracking-wider",
                        isInherited ? "bg-[#FFE66D] text-black shadow-[4px_4px_0px_0px_#000000]" : ""
                    )}>
                    {isInherited ? "Inheriting provider defaults" : "Override provider defaults"}
                </Button>
            )}

            {isInherited ? (
                <p className="text-xs font-semibold text-black">Currently inheriting provider defaults. Toggle to override and add custom values.</p>
            ) : (
                <div className="space-y-3">
                    {entries.length === 0 && (
                        <p className="text-xs font-semibold text-muted-foreground">No items added yet. Use the button below to add entries.</p>
                    )}
                    {entries.map((entry, index) => (
                        <div key={index} className="flex items-center gap-2">
                            <Input
                                value={entry}
                                placeholder={placeholder ?? "Enter value"}
                                onChange={(event) => updateEntry(index, event.target.value)}
                                className="flex-1"
                            />
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeEntry(index)}
                                className="text-xs font-bold uppercase tracking-wider">
                                Remove
                            </Button>
                        </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" onClick={addEntry} className="border-dashed text-xs">
                        + Add item
                    </Button>
                </div>
            )}
        </div>
    );
}

function ActionButtonsEditor({ value, onChange }: ActionButtonsEditorProps) {
    const entries = value ?? [];

    const updateEntry = (index: number, key: keyof ActionButton, val: string) => {
        const next = [...entries];
        next[index] = { ...next[index], [key]: val };
        onChange(next);
    };

    const removeEntry = (index: number) => {
        const next = entries.filter((_, idx) => idx !== index);
        onChange(next);
    };

    const addEntry = () => {
        if (entries.length >= 2) return;
        onChange([...entries, { label: "", url: "" }]);
    };

    return (
        <div className="space-y-3">
            {entries.map((entry, index) => (
                <div key={index} className="flex flex-col gap-2 border-4 border-black bg-[#F7F7F7] p-4 shadow-[4px_4px_0px_0px_#000000]">
                    <div className="grid gap-2 md:grid-cols-2">
                        <Input
                            value={entry.label}
                            placeholder="Label (Docs, Website, Buy)"
                            onChange={(event) => updateEntry(index, "label", event.target.value)}
                        />
                        <Input value={entry.url} placeholder="URL" onChange={(event) => updateEntry(index, "url", event.target.value)} />
                    </div>
                    <div className="flex justify-end">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeEntry(index)}
                            className="text-xs font-bold uppercase tracking-wider">
                            Remove
                        </Button>
                    </div>
                </div>
            ))}
            {entries.length < 2 && (
                <Button type="button" variant="outline" size="sm" onClick={addEntry} className="border-dashed text-xs">
                    + Add action button
                </Button>
            )}
        </div>
    );
}

function buildProviderDefaults(fields: FieldConfig[], existing?: ProviderValues): ProviderFormInputs {
    const defaults: ProviderFormInputs = {};
    for (const field of fields) {
        const raw = existing?.[field.key as keyof ProviderValues];
        switch (field.type) {
            case "boolean":
                defaults[field.key] = typeof raw === "boolean" ? raw : false;
                break;
            case "list":
                if (Array.isArray(raw)) {
                    const entries = toStringArray(raw);
                    defaults[field.key] = entries.length > 0 ? entries : [];
                } else if (typeof raw === "string" && raw.trim().length > 0) {
                    defaults[field.key] = [raw.trim()];
                } else {
                    defaults[field.key] = [];
                }
                break;
            case "actionButtons":
                defaults[field.key] = Array.isArray(raw) ? (raw as ActionButton[]) : [];
                break;
            default:
                defaults[field.key] = typeof raw === "string" || typeof raw === "number" ? String(raw) : "";
                break;
        }
    }
    return defaults;
}

function buildNetworkDefaults(
    fields: FieldConfig[],
    mode: NetworkFormMode,
    existing?: NetworkOverrideValues | NetworkDirectValues
): NetworkFormInputs {
    const defaults: NetworkFormInputs = {};
    for (const field of fields) {
        const raw = existing?.[field.key as keyof (NetworkOverrideValues | NetworkDirectValues)];
        switch (field.type) {
            case "boolean":
                if (mode === "network-override") {
                    defaults[field.key] = typeof raw === "boolean" ? raw : null;
                } else {
                    defaults[field.key] = typeof raw === "boolean" ? raw : false;
                }
                break;
            case "list":
                if (Array.isArray(raw)) {
                    const entries = toStringArray(raw);
                    defaults[field.key] = entries.length > 0 ? entries : mode === "network-override" ? null : [];
                } else if (raw === null && mode === "network-override") {
                    defaults[field.key] = null;
                } else if (typeof raw === "string" && raw.trim().length > 0) {
                    defaults[field.key] = [raw.trim()];
                } else {
                    defaults[field.key] = mode === "network-override" ? null : [];
                }
                break;
            case "actionButtons":
                defaults[field.key] = Array.isArray(raw) ? (raw as ActionButton[]) : [];
                break;
            default:
                defaults[field.key] = typeof raw === "string" || typeof raw === "number" ? String(raw) : "";
                break;
        }
    }
    return defaults;
}

function transformProviderInput(input: ProviderFormInputs, fields: FieldConfig[]): Record<string, unknown> {
    const transformed: Record<string, unknown> = {};
    for (const field of fields) {
        const raw = input[field.key];
        switch (field.type) {
            case "boolean":
                transformed[field.key] = Boolean(raw);
                break;
            case "list":
                transformed[field.key] = toStringArray(raw)
                    .map((entry) => entry.trim())
                    .filter(Boolean);
                break;
            case "actionButtons": {
                const buttons = Array.isArray(raw) ? (raw as ActionButton[]).filter((button) => button.label?.trim() && button.url?.trim()) : [];
                transformed[field.key] = buttons;
                break;
            }
            default:
                transformed[field.key] = typeof raw === "string" ? raw.trim() : (raw ?? "");
                break;
        }
    }
    return transformed;
}

function transformNetworkInput(input: NetworkFormInputs, fields: FieldConfig[], mode: NetworkFormMode): Record<string, unknown> {
    const transformed: Record<string, unknown> = {};
    for (const field of fields) {
        const raw = input[field.key];
        switch (field.type) {
            case "boolean":
                if (mode === "network-override") {
                    transformed[field.key] = typeof raw === "boolean" ? raw : raw === null ? null : null;
                } else {
                    transformed[field.key] = Boolean(raw);
                }
                break;
            case "list": {
                if (mode === "network-override" && raw === null) {
                    transformed[field.key] = null;
                    break;
                }
                const entries = toStringArray(raw)
                    .map((entry) => entry.trim())
                    .filter(Boolean);
                transformed[field.key] = mode === "network-override" ? (entries.length ? entries : null) : entries;
                break;
            }
            case "actionButtons": {
                const buttons = Array.isArray(raw) ? (raw as ActionButton[]).filter((button) => button.label?.trim() && button.url?.trim()) : [];
                transformed[field.key] = buttons;
                break;
            }
            default: {
                const text = typeof raw === "string" ? raw.trim() : "";
                transformed[field.key] = text;
                break;
            }
        }
    }
    return transformed;
}

function toStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) {
        return [];
    }

    return value.filter((entry): entry is string => typeof entry === "string");
}

function slugify(value: string): string {
    return value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 120);
}

function buildSubmissionSummary({
    category,
    scope,
    provider,
    network
}: {
    category: SubmissionCategory;
    scope: SubmissionScope;
    provider?: ProviderValues;
    network?: NetworkOverrideValues | NetworkDirectValues;
}): SubmissionSummary {
    const summary: SubmissionSummary = {};

    if (provider) {
        const row = serializeProviderRow(category, provider);
        summary.providerRow = row;
        summary.providerCsv = toCsvLine(row);
    }

    if (network) {
        const row =
            scope === "network-reference"
                ? serializeNetworkOverrideRow(category, network as NetworkOverrideValues)
                : serializeNetworkDirectRow(category, network as NetworkDirectValues);
        summary.networkRow = row;
        summary.networkCsv = toCsvLine(row);
    }

    return summary;
}
