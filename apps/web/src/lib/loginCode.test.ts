import { describe, expect, it } from "vitest";
import { codeMail, hashCode, normalizeEmail, overIpv4 } from "./loginCode";

describe("normalizeEmail", () => {
  it("lower-cases and trims", () => expect(normalizeEmail("  Dana.L+x@Example.CO.il ")).toBe("dana.l+x@example.co.il"));
  it("refuses anything but one plain address", () => {
    for (const bad of ["", null, "dana", "dana@example", "a@b.com,c@d.com", "a@b.com c@d.com", '"a@b.com"@c.com', "Dana <a@b.com>", "a@b.com\r\nBcc: c@d.com", "a@@b.com", "דנה@example.com"])
      expect(normalizeEmail(bad), String(bad)).toBeNull();
  });
  it("sees through look-alike characters", () => expect(normalizeEmail("a＠b.com")).toBe("a@b.com"));
});

describe("hashCode", () => {
  it("binds the code to the request, the address and the secret", () => {
    const base = hashCode("id", "a@b.com", "123456", "s");
    expect(hashCode("id", "a@b.com", "123456", "s")).toBe(base);
    for (const other of [hashCode("id2", "a@b.com", "123456", "s"), hashCode("id", "c@b.com", "123456", "s"), hashCode("id", "a@b.com", "123457", "s"), hashCode("id", "a@b.com", "123456", "t")])
      expect(other).not.toBe(base);
  });
});

it("the letter carries the code in both versions", () => {
  const mail = codeMail("012345");
  expect(mail.text).toContain("012345");
  expect(mail.html).toContain("012345");
});

describe("overIpv4", () => {
  it("connects to the IPv4 address, and keeps the name, the port, the user and the options", async () =>
    expect(await overIpv4("smtp://user:p%40ss@localhost:2525?ignoreTLS=true")).toBe("smtp://user:p%40ss@127.0.0.1:2525?ignoreTLS=true&servername=localhost"));
  it("leaves an address, and a name that has no IPv4, as they are", async () => {
    expect(await overIpv4("smtp://127.0.0.1:25")).toBe("smtp://127.0.0.1:25");
    expect(await overIpv4("smtp://no-such-host.invalid:25")).toBe("smtp://no-such-host.invalid:25");
  });
});
