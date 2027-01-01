// Envia ao administrador o que houve de novo na árvore. Chamada pelo relógio da base (supabase/avisos-relogio.sql).
// Segredo: ARVORE_GMAIL_PASS, a palavra-passe de aplicação do Gmail, guardada só nos segredos das funções do Supabase.
// ARVORE_GMAIL é o endereço, ARVORE_SITE o endereço da árvore (https://…, sem barra no fim).
import nodemailer from "npm:nodemailer@11.4.1";
import { mensagem } from "./mensagem.js";
const EU = Deno.env.get("ARVORE_GMAIL") || "", SITE = Deno.env.get("ARVORE_SITE") || "", NOME = Deno.env.get("ARVORE_NOME") || "Árvore da Família", URL_ = Deno.env.get("SUPABASE_URL"), KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const rpc = async (f: string, b: unknown) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${f}`, { method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(b) });
  if (!r.ok) throw new Error(`${f} ${r.status}`); const t = await r.text(); return t ? JSON.parse(t) : null;
};
const diz = (status: number, o: unknown) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
Deno.serve(async req => {
  const p_token = req.headers.get("x-arvore") || ""; let n;
  if (req.method !== "POST" || !/^[0-9a-f]{64}$/.test(p_token)) return diz(401, { erro: "sem acesso" });
  try { n = await rpc("arv_notice", { p_token }) } catch (_) { return diz(401, { erro: "sem acesso" }) }
  if (!n || n.ate_log === undefined) return diz(200, { enviado: false });
  const pass = (Deno.env.get("ARVORE_GMAIL_PASS") || "").replace(/\s/g, ""); if (!pass || !EU) return diz(503, { erro: "falta ARVORE_GMAIL_PASS" });
  try {
    const m = mensagem(n, SITE);
    await nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: EU, pass } })
      .sendMail({ from: { name: NOME, address: EU }, to: EU, subject: m.assunto, text: m.texto, html: m.html });
    await rpc("arv_notice_done", { p_token, p_log: n.ate_log, p_at: n.ate });
    return diz(200, { enviado: true });
  } catch (e) { console.error("aviso não enviado:", (e as { code?: string }).code || (e as Error).name); return diz(502, { erro: "não enviado" }) }
});
