// Envia um convite ou uma resposta pelo Gmail do dono da árvore. Quem pode, para quem e quantos por dia decide a base (supabase/enviar-email.sql), com a sessão de quem chama.
// Segredo: ARVORE_GMAIL_PASS, o mesmo dos avisos, guardado só no Supabase. ARVORE_GMAIL, ARVORE_SITE e ARVORE_NOME dizem de quem e de onde.
import nodemailer from "npm:nodemailer@11.4.1";
const EU = Deno.env.get("ARVORE_GMAIL") || "", SITE = Deno.env.get("ARVORE_SITE") || "", NOME = Deno.env.get("ARVORE_NOME") || "Árvore da Família", URL_ = Deno.env.get("SUPABASE_URL"), KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const H = { "Access-Control-Allow-Origin": SITE, "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST", "Vary": "Origin" };
const diz = (status: number, o: unknown) => new Response(JSON.stringify(o), { status, headers: { ...H, "Content-Type": "application/json" } });
Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: H });
  const auth = req.headers.get("authorization") || ""; if (req.method !== "POST" || !auth) return diz(401, { erro: "Sem acesso." });
  const rpc = async (f: string, b: unknown) => { const r = await fetch(`${URL_}/rest/v1/rpc/${f}`, { method: "POST", headers: { apikey: KEY, Authorization: auth, "Content-Type": "application/json" }, body: JSON.stringify(b) }), t = await r.text(), d = t ? JSON.parse(t) : null; if (!r.ok) throw new Error(d?.message || "Sem acesso."); return d };
  let c: { para?: unknown; tipo?: unknown; assunto?: unknown; texto?: unknown }, id: number;
  try { c = await req.json() } catch (_) { return diz(400, { erro: "Pedido inválido." }) }
  const para = String(c.para ?? "").trim().toLowerCase(), texto = String(c.texto ?? "").trim(), assunto = String(c.assunto ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 150);
  if (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(para) || !assunto || !texto || texto.length > 5000) return diz(400, { erro: "Falta o email, o assunto ou o texto." });
  const pass = (Deno.env.get("ARVORE_GMAIL_PASS") || "").replace(/\s/g, ""); if (!pass || !EU) return diz(503, { erro: "Falta a ligação ao Gmail." });
  try { id = await rpc("mail_begin", { p_to: para, p_tipo: c.tipo }) } catch (e) { return diz(403, { erro: (e as Error).message }) }
  try { await nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: EU, pass } }).sendMail({ from: { name: NOME, address: EU }, to: { name: "", address: para }, subject: assunto, text: texto }) }
  catch (e) { console.error("email não enviado:", (e as { code?: string }).code || (e as Error).name); return diz(502, { erro: "O Gmail não aceitou o envio. Tente outra vez." }) }
  try { await rpc("mail_done", { p_id: id }) } catch (_) { /* já seguiu */ }
  return diz(200, { enviado: true });
});
