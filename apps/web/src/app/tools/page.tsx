import { PageHead } from "@/components/PageHead";
import { Night } from "@/components/Night";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card } from "@electricademy/ui";
import { TOOL_CATEGORIES } from "@/lib/tools";

export const metadata: Metadata = { title: "כלים ומחשבונים" };

export default function ToolsCatalogPage() {
  return (
    <div className="space-y-10">
      <Night />
      <PageHead scene="mv" title="כלים ומחשבונים" subtitle="קטלוג מחשבונים לחשמלאים, מתכננים וסטודנטים, מסודר לפי קטגוריות. כל החישובים שקופים ומוסברים." />
      {TOOL_CATEGORIES.map((category) => (
        <section key={category.slug} id={category.slug} aria-labelledby={`cat-${category.slug}`} className="scroll-mt-24">
          <div className="mb-4">
            <h2 id={`cat-${category.slug}`} className="flex items-center gap-2 text-2xl font-bold">
              <category.icon className="size-6 text-spark-300" aria-hidden />
              {category.title}
            </h2>
            <p className="mt-1 text-slate-600 dark:text-slate-400">{category.description}</p>
          </div>
          <ul className={category.tools.length > 2 ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-4 sm:grid-cols-[repeat(auto-fit,minmax(18rem,1fr))]"}>
            {category.tools.map((tool) => (
              <li key={tool.slug}>
                <Link href={`/tools/${tool.slug}`} className="group block h-full rounded-(--radius-card) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500">
                  <Card className="flex h-full flex-col transition group-hover:ring-brand-400 dark:group-hover:ring-brand-600">
                    <div className="flex items-start justify-between gap-2">
                      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300 ring-1 ring-brand-400/40 shadow-[0_0_24px_-6px] shadow-brand-500">
                        <tool.icon className="size-7" />
                      </span>
                      {tool.tier === "pro" ? <Badge tone="pro">Pro</Badge> : <Badge tone="success">חינם</Badge>}
                    </div>
                    <h3 className="mt-3 text-lg font-bold">{tool.title}</h3>
                    <p className="mt-1 flex-1 text-sm text-slate-600 dark:text-slate-400">{tool.description}</p>
                    <span className="mt-4 text-sm font-semibold text-brand-700 dark:text-brand-300">לפתיחת הכלי ←</span>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
