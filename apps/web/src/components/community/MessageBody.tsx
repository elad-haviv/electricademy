import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { Quote as QuoteIcon } from "lucide-react";
import { cn } from "@electricademy/ui";
import { saysThat, type Block, type Inline, type List, type MessageDoc, type Paragraph, type Quote } from "@/lib/community/doc";
import { messageHref } from "@/lib/community/labels";
import { profileHref } from "@/lib/community/profile";

const LONG_QUOTE = 280;

interface Context {
  threadId: number;
  /** What the quoted messages say now. A quote whose words are no longer there is not shown. */
  quotes: Record<number, { author: string; text: string }>;
  me?: string;
}

/** A message as React elements, never as HTML. The editor writes with the same class, so what is typed is what is seen. */
export function MessageBody({ doc, className, ...context }: { doc: MessageDoc; className?: string } & Context) {
  return (
    <div className={cn("message-body", className)} data-message-text>
      {doc.content.map((b, i) => (
        <Fragment key={i}>{block(b, context)}</Fragment>
      ))}
    </div>
  );
}

function block(b: Block, context: Context): ReactNode {
  if (b.type === "quote") return <QuotedWords quote={b} {...context} />;
  if (b.type === "blockquote") return <blockquote>{b.content.map((c, i) => <Fragment key={i}>{flow(c, context)}</Fragment>)}</blockquote>;
  return flow(b, context);
}

function flow(b: Paragraph | List, context: Context): ReactNode {
  if (b.type === "paragraph") return <p dir="auto">{b.content?.length ? b.content.map((c, i) => <Fragment key={i}>{inline(c, context)}</Fragment>) : <br />}</p>;
  const Tag = b.type === "bulletList" ? "ul" : "ol";
  return (
    <Tag>
      {b.content.map((item, i) => (
        <li key={i}>{item.content.map((c, j) => <Fragment key={j}>{flow(c, context)}</Fragment>)}</li>
      ))}
    </Tag>
  );
}

function inline(c: Inline, { me }: Context): ReactNode {
  if (c.type === "hardBreak") return <br />;
  if (c.type === "mention") return <Link href={profileHref(c.attrs.id)} prefetch={false} className={cn("mention", c.attrs.id === me && "mention-me")}><bdi>@{c.attrs.label}</bdi></Link>;
  let out: ReactNode = c.text;
  for (const m of c.marks ?? [])
    out =
      m.type === "bold" ? (
        <strong>{out}</strong>
      ) : (
        <a href={m.attrs.href} target="_blank" rel="ugc nofollow noopener noreferrer">
          {out}
        </a>
      );
  return out;
}

function QuotedWords({ quote, threadId, quotes }: { quote: Quote } & Context) {
  const { post, text } = quote.attrs;
  const source = quotes[post];
  if (!source || !text || !saysThat(source.text, text))
    return (
      <p className="quoted text-slate-700! dark:text-slate-300!">
        {source ? (
          <>
            הציטוט לא מוצג, כי ההודעה של <bdi>{source.author}</bdi> השתנתה מאז. <Link href={messageHref(threadId, post)}>לנוסח העדכני</Link>
          </>
        ) : (
          "הציטוט לא מוצג, כי ההודעה המקורית הוסרה."
        )}
      </p>
    );
  const long = text.length > LONG_QUOTE;
  return (
    <figure className="quoted">
      <figcaption>
        <QuoteIcon className="size-4 shrink-0 -scale-x-100" aria-hidden />
        <Link href={messageHref(threadId, post)}>
          <bdi>{source.author}</bdi> כתב/ה:
        </Link>
      </figcaption>
      {long ? (
        <details>
          <summary>
            <span className="quoted-start">{text.slice(0, LONG_QUOTE - 40).trimEnd()}…</span> <span className="quoted-more">הצגת הציטוט המלא</span>
          </summary>
          <p dir="auto">{text}</p>
        </details>
      ) : (
        <p dir="auto">{text}</p>
      )}
    </figure>
  );
}
