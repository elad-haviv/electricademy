/** Word, Google Docs and other sites: the words and their structure come in, their looks stay out. */
export function cleanPaste(html: string): { html: string; images: number } {
  const page = new DOMParser().parseFromString(html, "text/html");
  const images = page.querySelectorAll("img").length;
  wordLists(page);
  page.querySelectorAll("img,style,script,meta,link").forEach((el) => el.remove());
  page.querySelectorAll("table").forEach(plainCells);
  const rename = (from: string, to: string) =>
    page.querySelectorAll(from).forEach((el) => {
      const next = page.createElement(to);
      next.append(...el.childNodes);
      el.replaceWith(next);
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

/** The site's tables have no merged cells: a merged one becomes a cell and empty ones beside it. */
function plainCells(table: HTMLTableElement) {
  const rows = [...table.rows];
  const empty = (like: HTMLTableCellElement) => table.ownerDocument.createElement(like.localName);
  const span = (cell: HTMLTableCellElement, name: string) => Math.min(20, Math.max(1, Number(cell.getAttribute(name)) || 1));
  rows.forEach((row) => {
    for (let i = 0; i < row.cells.length; i++) {
      const cell = row.cells[i]!;
      for (let n = span(cell, "colspan"); n > 1; n--) cell.after(empty(cell));
      cell.removeAttribute("colspan");
    }
  });
  rows.forEach((row, r) => {
    [...row.cells].forEach((cell, i) => {
      for (let n = 1; n < span(cell, "rowspan"); n++) {
        const below = rows[r + n];
        if (below) below.insertBefore(empty(cell), below.cells[i] ?? null);
      }
      cell.removeAttribute("rowspan");
    });
  });
}
