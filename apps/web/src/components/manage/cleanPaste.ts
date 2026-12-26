/** Word, Google Docs and other sites: the words and their structure come in, their looks stay out. */
export function cleanPaste(html: string): { html: string; images: number } {
  const page = new DOMParser().parseFromString(html, "text/html");
  const images = page.querySelectorAll("img").length;
  wordLists(page);
  page.querySelectorAll("img,style,script,meta,link").forEach((el) => el.remove());
  formulas(page);
  const rename = (from: string, to: string) =>
    page.querySelectorAll(from).forEach((el) => {
      const next = page.createElement(to);
      next.append(...el.childNodes);
      el.replaceWith(next);
    });
  // the first row of a table looks like a heading by the table's own choice
  page.querySelectorAll("th").forEach((th) => {
    const td = page.createElement("td");
    for (const span of ["colspan", "rowspan"]) if (th.hasAttribute(span)) td.setAttribute(span, th.getAttribute(span)!);
    td.append(...th.childNodes);
    th.replaceWith(td);
  });
  rename("h1", "h2");
  rename("h5,h6", "h4");
  return { html: page.body.innerHTML, images };
}

/** Word writes a list as paragraphs, each with its bullet or number typed into it. */
function wordLists(page: Document) {
  let list: HTMLElement | null = null;
  for (const p of page.querySelectorAll<HTMLElement>("p")) {
    if (!/mso-list:\s*l\d/i.test(p.getAttribute("style") ?? "")) continue;
    const mark = [...p.querySelectorAll("span")].find((s) => /mso-list:\s*ignore/i.test(s.getAttribute("style") ?? ""));
    const type = /^[\s(]*(\d+|[a-zא-ת])[.)]/i.test(mark?.textContent ?? "") ? "ol" : "ul";
    mark?.remove();
    if (!list || list.nextElementSibling !== p || list.localName !== type) {
      list = page.createElement(type);
      p.before(list);
    }
    const item = page.createElement("li");
    item.append(...p.childNodes);
    list.append(item);
    p.remove();
  }
}

/** A formula that was copied from a page, of this site or another one that uses KaTeX, stays a formula. */
function formulas(page: Document) {
  page.querySelectorAll(".katex").forEach((el) => {
    const tex = el.querySelector('annotation[encoding="application/x-tex"]')?.textContent?.trim();
    if (!tex) return;
    const whole = el.closest(".katex-display");
    const next = page.createElement(whole ? "div" : "span");
    next.setAttribute("data-tex", tex);
    next.textContent = tex;
    (whole ?? el).replaceWith(next);
  });
}
