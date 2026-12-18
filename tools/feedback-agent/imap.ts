/**
 * Lettura della casella via IMAP, in sola lettura: nessun messaggio viene spostato, cancellato
 * o segnato come letto. Le credenziali arrivano solo da variabili d'ambiente (segreti di GitHub).
 */

export interface MailItem {
  /** Identificativo stabile del messaggio (hash del Message-ID, senza dati personali). */
  id: string;
  date: string;
  text: string;
}

export interface ImapConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  mailbox: string;
  /** Messaggi più vecchi di questa data non vengono letti. */
  since: Date;
}

export function configFromEnv(env: NodeJS.ProcessEnv, since: Date): ImapConfig {
  const need = (k: string) => {
    const v = env[k];
    if (!v) throw new Error(`Manca la variabile ${k}: impostala come segreto del repository (Settings → Secrets and variables → Actions).`);
    return v;
  };
  return {
    host: need("IMAP_HOST"),
    port: Number(env.IMAP_PORT || 993),
    user: need("IMAP_USER"),
    password: need("IMAP_PASSWORD"),
    mailbox: env.IMAP_MAILBOX || "INBOX",
    since,
  };
}

async function sha(text: string): Promise<string> {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(text).digest("hex").slice(0, 12);
}

/** Descrizione leggibile di un errore IMAP: imapflow spesso lascia vuoto `message` e mette i dettagli altrove. */
export function describeImapError(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  const x = e as Error & Record<string, unknown>;
  const parts = [x.message || x.name || "errore senza descrizione"];
  for (const k of ["code", "responseStatus", "responseText", "serverResponseCode", "executedCommand"]) {
    if (x[k] !== undefined && x[k] !== "") parts.push(`${k}=${String(x[k]).replace(/\s+/g, " ").slice(0, 200)}`);
  }
  if (x.authenticationFailed) parts.push("autenticazione rifiutata");
  return parts.join(" · ");
}

/** Vero se l'errore è un rifiuto delle credenziali: in quel caso ripetere non serve. */
export function isAuthError(e: unknown): boolean {
  return !!(e && typeof e === "object" && (e as { authenticationFailed?: boolean }).authenticationFailed);
}

/**
 * Come fetchReports, ma riprova dopo un errore temporaneo (server occupato, connessione chiusa).
 * Un rifiuto delle credenziali non viene ripetuto.
 */
export async function fetchReportsWithRetry(
  cfg: ImapConfig,
  isReport: (text: string) => boolean,
  attempts = 3,
  waitMs = 20_000,
  fetcher = fetchReports,
): Promise<MailItem[]> {
  for (let i = 1; ; i++) {
    try {
      return await fetcher(cfg, isReport);
    } catch (e) {
      if (isAuthError(e) || i >= attempts) throw e;
      console.log(`Casella di posta non raggiungibile (tentativo ${i} di ${attempts}): ${describeImapError(e)}. Riprovo tra ${waitMs / 1000} s.`);
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
}

/** Scarica i messaggi dal giorno `since` e restituisce il testo di quelli che contengono un rapporto. */
export async function fetchReports(cfg: ImapConfig, isReport: (text: string) => boolean): Promise<MailItem[]> {
  // Import dinamici: le librerie servono solo nell'agente, non nel gioco.
  const imapflowName = "imapflow";
  const mailparserName = "mailparser";
  const { ImapFlow } = (await import(imapflowName)) as { ImapFlow: new (o: unknown) => any };
  const { simpleParser } = (await import(mailparserName)) as { simpleParser: (src: Buffer) => Promise<any> };

  const client = new ImapFlow({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 993,
    auth: { user: cfg.user, pass: cfg.password },
    logger: false,
  });
  // Senza questo gestore una disconnessione del server farebbe cadere il processo senza messaggio.
  let lastError: unknown = null;
  client.on("error", (e: unknown) => {
    lastError = e;
  });
  const out: MailItem[] = [];
  try {
    await client.connect();
  } catch (e) {
    throw lastError && !(e instanceof Error && e.message) ? lastError : e;
  }
  try {
    await client.mailboxOpen(cfg.mailbox, { readOnly: true });
    const uids: number[] = (await client.search({ since: cfg.since }, { uid: true })) || [];
    for (const uid of uids) {
      const msg = await client.fetchOne(String(uid), { source: true, envelope: true }, { uid: true });
      if (!msg?.source || msg.source.length > 5_000_000) continue;
      const parsed = await simpleParser(msg.source);
      const text: string = parsed.text || "";
      if (!isReport(text)) continue;
      const messageId: string = parsed.messageId || msg.envelope?.messageId || `${uid}-${parsed.date?.toISOString?.() ?? ""}`;
      out.push({ id: await sha(messageId), date: (parsed.date ?? new Date()).toISOString(), text });
    }
  } finally {
    await client.logout().catch(() => undefined);
  }
  return out;
}
