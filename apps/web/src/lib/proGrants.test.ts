import { describe, expect, it } from "vitest";
import { parseGrantEmails } from "@electricademy/db";

describe("parseGrantEmails (PRO_GRANT_EMAILS)", () => {
  it("is empty when the variable is not set", () => {
    for (const v of [undefined, null, "", "   ", ",;"]) expect(parseGrantEmails(v)).toEqual([]);
  });

  it("reads a list written with commas, semicolons, spaces or line breaks", () => {
    expect(parseGrantEmails("a@x.com, b@y.co.il;c@z.org\n d@w.io")).toEqual(["a@x.com", "b@y.co.il", "c@z.org", "d@w.io"]);
  });

  it("ignores letter case and repeats, as mail providers do", () => {
    expect(parseGrantEmails("Dana.Levi@Gmail.com, dana.levi@gmail.com")).toEqual(["dana.levi@gmail.com"]);
  });

  it("drops what is not an address, so a typo grants nobody", () => {
    expect(parseGrantEmails("everyone, *, @gmail.com, a@b, ok@site.com")).toEqual(["ok@site.com"]);
  });
});
