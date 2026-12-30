import { Fragment, type ReactNode } from "react";
import { splitMixed } from "./mixedText";

/** Renders a Hebrew string with its technical runs kept left to right; see `splitMixed`. */
export function Mixed({ text }: { text: string }): ReactNode {
  return splitMixed(text).map((part, i) =>
    part.ltr ? (
      <bdi key={i} dir="ltr" className={part.text.length <= 12 ? "whitespace-nowrap tabular-nums" : "tabular-nums"}>
        {part.text}
      </bdi>
    ) : (
      <Fragment key={i}>{part.text}</Fragment>
    ),
  );
}
