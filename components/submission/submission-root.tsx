"use client";

import { useCallback, useMemo, useState } from "react";
import type { Session } from "next-auth";
import { signIn, signOut, useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { SubmissionWizard } from "./wizard/submission-wizard";
import type { SubmissionWizardData, SubmissionWizardStep } from "./wizard/types";

interface SubmissionRootProps {
    initialSession: Session | null;
}

export function SubmissionRoot({ initialSession }: SubmissionRootProps) {
    const { data: runtimeSession } = useSession();
    const session = runtimeSession ?? initialSession;
    const [step, setStep] = useState<SubmissionWizardStep>("intro");
    const [wizardData, setWizardData] = useState<SubmissionWizardData>({
        category: undefined,
        scope: undefined
    });

    const resetWizard = useCallback(() => {
        setWizardData({});
        setStep("intro");
    }, []);

    const headerActions = useMemo(() => {
        if (!session) {
            return (
                <Button variant="accent" className="px-5 py-2 text-sm" onClick={() => signIn("github")}>
                    Connect GitHub
                </Button>
            );
        }

        return (
            <div className="flex items-center gap-3">
                <div className="flex items-center gap-3 border-4 border-black bg-[#FFE66D] px-4 py-2 shadow-[4px_4px_0px_0px_#000000]">
                    <div className="flex h-10 w-10 items-center justify-center border-4 border-black bg-[#FF6B35] text-xs font-black uppercase text-black">
                        {session.user?.name?.charAt(0) ?? session.user?.email?.charAt(0) ?? "U"}
                    </div>
                    <div className="flex flex-col leading-tight">
                        <span className="text-xs font-bold uppercase tracking-wider text-black">Signed in</span>
                        <span className="font-bold text-black">{session.user?.name ?? session.user?.email ?? "GitHub contributor"}</span>
                    </div>
                </div>
                <Button variant="ghost" className="text-sm font-bold uppercase tracking-wider text-black" onClick={() => signOut()}>
                    Sign out
                </Button>
            </div>
        );
    }, [session]);

    return (
        <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 pb-16 pt-10">
            <header className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between border-b border-gray-6 pb-8 dash-bottom-accent">
                <div>
                    <span className="text-xs font-semibold uppercase tracking-[0.3em] text-[#FF6B35]">Chain.Love</span>
                    <h1 className="mt-2 text-3xl font-semibold text-contrast-white md:text-4xl">Chain.Love Contributor</h1>
                    <p className="mt-3 max-w-3xl text-sm text-gray-11 md:text-base">
                        Guiding non-technical contributors through the Chain.Love style guide to add providers, categories, and overrides without
                        touching Git.
                    </p>
                </div>
                {headerActions}
            </header>

            {!session ? (
                <UnauthenticatedIntro />
            ) : (
                <SubmissionWizard
                    step={step}
                    onStepChange={setStep}
                    data={wizardData}
                    onDataChange={setWizardData}
                    session={session}
                    onReset={resetWizard}
                />
            )}
        </div>
    );
}

function UnauthenticatedIntro() {
    return (
        <section className="mt-16 flex flex-col gap-10 border-4 border-black bg-white p-10 shadow-[12px_12px_0px_0px_#000000]">
            <div className="max-w-3xl">
                <h2 className="text-2xl font-black text-black md:text-4xl">Connect your GitHub to start contributing</h2>
                <p className="mt-4 text-sm font-semibold leading-relaxed text-black md:text-base">
                    This helper walks you through Chain.Love's contribution requirements, validates your data, and opens a pull request on your
                    behalf. Connect your GitHub account to fork the dataset repository and submit entries automatically.
                </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
                <InfoCard
                    title="When to add a provider entry?"
                    description="Create or update entries under providers/<category>.csv when details apply across multiple networks. Network CSVs can then inherit these defaults."
                    points={[
                        "Reusable facts like pricing tiers, capabilities, analytics",
                        "Keeps network listings consistent across ecosystems",
                        "Slug must be unique per category (kebab-case)"
                    ]}
                />
                <InfoCard
                    title="When to add a network entry?"
                    description="Use networks/<chain>/<category>.csv to reflect chain-specific availability or overrides."
                    points={[
                        "Reference a base provider with !provider:<slug>",
                        "Override only what changes (pricing, SLAs, regions)",
                        "Leave cells blank to inherit provider defaults"
                    ]}
                />
            </div>
            <div className="border-4 border-black bg-[#FFE66D] p-6 shadow-[6px_6px_0px_0px_#000000]">
                <p className="font-black uppercase tracking-wider text-black">Style guide & resources</p>
                <ul className="mt-3 space-y-2 text-sm font-bold text-black">
                    <li>
                        <a
                            className="text-[#FF6B35] underline decoration-4 underline-offset-4 hover:text-black cursor-pointer"
                            href="https://github.com/Chain-Love/chain-love/wiki/Style-Guide"
                            target="_blank"
                            rel="noreferrer">
                            Chain.Love Style Guide
                        </a>
                    </li>
                    <li>
                        <a
                            className="text-[#FF6B35] underline decoration-4 underline-offset-4 hover:text-black cursor-pointer"
                            href="https://chain-love.gitbook.io/chain-love-docs"
                            target="_blank"
                            rel="noreferrer">
                            GitBook Overview
                        </a>
                    </li>
                    <li>
                        <a
                            className="text-[#FF6B35] underline decoration-4 underline-offset-4 hover:text-black cursor-pointer"
                            href="https://github.com/Chain-Love/chain-love/wiki/Provider-References"
                            target="_blank"
                            rel="noreferrer">
                            Provider references & overrides
                        </a>
                    </li>
                </ul>
            </div>
            <div>
                <Button size="lg" className="w-fit" onClick={() => signIn("github")}>
                    Connect GitHub to begin
                </Button>
            </div>
        </section>
    );
}

interface InfoCardProps {
    title: string;
    description: string;
    points: string[];
}

function InfoCard({ title, description, points }: InfoCardProps) {
    return (
        <div className="h-full border-4 border-black bg-white p-6 shadow-[8px_8px_0px_0px_#000000] transition-all hover:shadow-[12px_12px_0px_0px_#000000] hover:-translate-x-1 hover:-translate-y-1">
            <h3 className="text-lg font-black text-black">{title}</h3>
            <p className="mt-2 text-sm font-semibold text-black">{description}</p>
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
