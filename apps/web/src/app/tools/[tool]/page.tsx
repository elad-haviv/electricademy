import { PageHead } from "@/components/PageHead";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@electricademy/ui";
import { can } from "@electricademy/auth";
import { CableSizingCalculator } from "@/components/calculators/CableSizingCalculator";
import { ShortCircuitCalculator } from "@/components/calculators/ShortCircuitCalculator";
import { TripCurveTool } from "@/components/calculators/TripCurveTool";
import { VoltageDropCalculator } from "@/components/calculators/VoltageDropCalculator";
import { ReportMistake } from "@/components/feedback/ReportMistake";
import { Paywall } from "@/components/Paywall";
import { getCurrentAccess, getSessionUser } from "@/lib/session";
import { getTool, type ToolSlug } from "@/lib/tools";

// Reads the session on every request (Pro tools are gated).
export const dynamic = "force-dynamic";

const CALCULATORS: Record<ToolSlug, React.ComponentType> = {
  "cable-selection": CableSizingCalculator,
  "voltage-drop": VoltageDropCalculator,
  "transformer-short-circuit": ShortCircuitCalculator,
  "trip-curve": TripCurveTool,
};

export async function generateMetadata({ params }: { params: Promise<{ tool: string }> }): Promise<Metadata> {
  const entry = getTool((await params).tool);
  return { title: entry?.tool.title, description: entry?.tool.description };
}

export default async function ToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const entry = getTool((await params).tool);
  if (!entry) notFound();
  const { tool, category } = entry;
  const Calculator = CALCULATORS[tool.slug];

  let unlocked = true;
  let loggedIn = false;
  if (tool.tier === "pro") {
    const [access, user] = await Promise.all([getCurrentAccess(), getSessionUser()]);
    unlocked = can(access, "tools.professional");
    loggedIn = Boolean(user);
  }

  return (
    <div className="space-y-6">
      <PageHead
        scene={category.slug === "design" ? "lv" : "mv"}
        crumbs={
          <>
            <Link href="/tools">כלים</Link>
            <span className="mx-2" aria-hidden>
              /
            </span>
            <Link href={`/tools#${category.slug}`}>{category.title}</Link>
          </>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300 ring-1 ring-brand-400/40 shadow-[0_0_24px_-6px] shadow-brand-500 max-md:hidden">
              <tool.icon className="size-7" />
            </span>
            {tool.title}
            {tool.tier === "pro" && <Badge tone="pro">Pro</Badge>}
          </span>
        }
        subtitle={tool.description}
      />
      {unlocked ? <Calculator /> : <Paywall title="מחשבון מקצועי למנויי Pro" loggedIn={loggedIn} />}
      {unlocked && <ReportMistake about={`tool:${tool.slug}`} />}
    </div>
  );
}
