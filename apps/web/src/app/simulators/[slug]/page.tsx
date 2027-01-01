import { PageHead } from "@/components/PageHead";
import { Night } from "@/components/Night";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Badge, buttonClass, Card } from "@electricademy/ui";
import { Tags } from "@/components/manage/Tags";
import { ReportMistake } from "@/components/feedback/ReportMistake";
import { HiddenBadge } from "@/components/HiddenBadge";
import { EditText } from "@/components/manage/EditText";
import { ItemTools } from "@/components/manage/ItemTools";
import { Paywall } from "@/components/Paywall";
import { SimFrame } from "@/components/SimFrame";
import { LEVEL_LABELS } from "@/lib/labels";
import { getCurrentAccess, getSessionUser } from "@/lib/session";
import { canUseSimulator, getSimulator, isOwnSimulator, simulatorOrigin } from "@/lib/simulators";

// Reads the database / session on every request.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const sim = await getSimulator((await params).slug);
  return { title: sim?.name ?? "סימולטור", description: sim?.description };
}

export default async function SimulatorPage({ params }: { params: Promise<{ slug: string }> }) {
  const sim = await getSimulator((await params).slug);
  if (!sim) notFound();
  const [access, user] = await Promise.all([getCurrentAccess(), getSessionUser()]);
  const unlocked = canUseSimulator(sim, access);
  const own = isOwnSimulator(sim);
  const origin = simulatorOrigin(sim);

  return (
    <div className="space-y-4">
      <Night />
      <PageHead
        crumbs={<Link href="/simulators">כל הסימולטורים</Link>}
        title={<EditText kind="sim" id={sim.slug} field="title">{sim.name}</EditText>}
        subtitle={<EditText kind="sim" id={sim.slug} field="description">{sim.description}</EditText>}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Tags kind="sim" id={sim.slug} title={sim.name} tier={sim.tier === "pro" ? "pro" : "free"} ownTier />
            <Badge>{LEVEL_LABELS[sim.level] ?? sim.level}</Badge>
            <HiddenBadge item={sim} />
            <ItemTools kind="sim" id={sim.slug} title={sim.name} />
          </div>
        }
      />

      {!unlocked ? (
        <Paywall title={`${sim.name} זמין ב־Pro`} loggedIn={Boolean(user)} />
      ) : sim.embeddable && (own || origin) ? (
        <SimFrame slug={sim.slug} name={sim.name} url={sim.url} origin={own ? null : origin} loggedIn={Boolean(user)} />
      ) : (
        <Card className="flex flex-col items-start gap-3">
          <p>הסימולטור הזה נפתח באתר משלו.</p>
          <a href={sim.url} target="_blank" rel="noopener" className={buttonClass("primary")}>
            פתיחת הסימולטור ↗
          </a>
        </Card>
      )}
      {unlocked && <ReportMistake about={`sim:${sim.slug}`} />}
    </div>
  );
}
