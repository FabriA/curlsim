import { describe, expect, it } from "vitest";
import { describeImapError, fetchReportsWithRetry, isAuthError, type ImapConfig } from "../tools/feedback-agent/imap";

const cfg: ImapConfig = { host: "h", port: 993, user: "u", password: "p", mailbox: "INBOX", since: new Date(0) };

describe("agente segnalazioni: lettura IMAP robusta", () => {
  it("descrive anche gli errori di imapflow senza messaggio", () => {
    const e = Object.assign(new Error(""), { code: "ECONNRESET", responseText: "Too many connections" });
    const d = describeImapError(e);
    expect(d).toContain("ECONNRESET");
    expect(d).toContain("Too many connections");
  });
  it("riprova dopo un errore temporaneo", async () => {
    let n = 0;
    const out = await fetchReportsWithRetry(cfg, () => true, 3, 0, async () => {
      if (++n < 3) throw Object.assign(new Error(""), { code: "ECONNRESET" });
      return [{ id: "a", date: "d", text: "t" }];
    });
    expect(n).toBe(3);
    expect(out).toHaveLength(1);
  });
  it("non ripete un rifiuto delle credenziali", async () => {
    let n = 0;
    const err = Object.assign(new Error("Command failed"), { authenticationFailed: true });
    await expect(fetchReportsWithRetry(cfg, () => true, 3, 0, async () => { n++; throw err; })).rejects.toBe(err);
    expect(n).toBe(1);
    expect(isAuthError(err)).toBe(true);
  });
});
