// Prepara a árvore de uma família: junta familia.json ao código e escreve «publicar/» (o site) e «instalar.sql» (a base de dados).
//   node montar.mjs [familia.json] [pasta de saída]
//   node montar.mjs --exemplo          uma família inventada, para experimentar sem contas
// Não envia nada para lado nenhum e nunca mexe numa árvore que já exista.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from "node:fs"; import { fileURLToPath } from "node:url"; import { join, resolve } from "node:path";
const aqui = fileURLToPath(new URL(".", import.meta.url)), rd = f => readFileSync(join(aqui, f), "utf8");
export const ORDEM = ["base", "pedidos", "acessos", "aceitar-tudo", "email-pedidos", "registo", "repor", "avisos", "poupar", "mais-leve", "mais-tempo", "gravar-so-o-que-mudou", "enquadramento", "quem-esta", "enviar-email", "alteracoes-da-ficha", "hora-do-nascimento", "corrigir-pelo-link", "memorias", "videos", "fotos-melhoradas", "moradas", "recortes"];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), q = s => "'" + String(s).replace(/'/g, "''") + "'";
const BIBS = ["casas.js", "ceu.js", "rostos.js"];
const js = o => JSON.stringify(o).replace(/</g, "\\u003c");
export function confere(f) {
  const E = [], u = f.supabase?.url || "", k = f.supabase?.key || "";
  if (!f.nome?.trim()) E.push("Falta «nome».");
  if (f.site && !/^https:\/\/[a-z0-9.-]+$/i.test(f.site)) E.push("«site» tem de começar por https:// e não pode acabar em barra.");
  if (!!u !== !!k) E.push("Em «supabase» faltam o url ou a key.");
  if (u && !/^https:\/\/[a-z0-9.-]+$/i.test(u)) E.push("«supabase.url» não parece certo.");
  if (k) { let papel = ""; try { papel = JSON.parse(Buffer.from(k.split(".")[1], "base64url")).role } catch { } if (/^sb_secret_|^sbp_/.test(k) || papel === "service_role") E.push("PARE: «supabase.key» é uma chave secreta. Aqui só entra a chave pública (sb_publishable_…)."); else if (!/^sb_publishable_[\w-]+$/.test(k) && papel !== "anon") E.push("«supabase.key» não parece a chave pública (sb_publishable_…).") }
  if (u && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.dono?.email || "")) E.push("Falta «dono.email»: é a conta que manda na árvore.");
  for (const c of ["terras", "terrasMoradas"]) for (const t of f[c] || []) if (!(Array.isArray(t) && t.length === 4 && /^[a-z0-9 .'-]+$/.test(t[0]) && Math.abs(t[2]) <= 90 && Math.abs(t[3]) <= 180)) E.push(`«${c}»: ${JSON.stringify(t)} devia ser ["nome em minúsculas e sem acentos", "Nome a mostrar", latitude, longitude].`);
  for (const t of f.fontes || []) try { new RegExp(t[1]) } catch { E.push("«fontes»: não percebo " + t[1]) }
  return E;
}
function troca(s, a, b) { if (s.split(a).length !== 2) throw Error("não encontrei: " + String(a).slice(0, 60)); return s.split(a).join(b) }
export function pagina(f) {
  const { dono, supabase, ...publico } = f; let h = rd("index.html"); // o email do dono nunca vai na página, que se lê sem entrar
  h = troca(h, "window.ARVORE_ONLINE=null;", "window.ARVORE_ONLINE=" + (supabase?.url ? js({ url: supabase.url, key: supabase.key }) : "null") + ";");
  h = troca(h, '<script id="familia" type="application/json">{}</script>', `<script id="familia" type="application/json">${js(publico)}</script>`);
  h = troca(h, "<title>Árvore da Família</title>", `<title>${esc(f.nome)}</title>`); h = troca(h, 'property="og:title" content="Árvore da Família"', `property="og:title" content="${esc(f.nome)}"`);
  h = troca(h, '<div class="brand-t"><h1>Árvore da família</h1>', `<div class="brand-t"><h1>${esc(f.nome)}</h1>`);
  if (f.descricao) h = h.replace(/((?:name="description"|property="og:description") content=")[^"]*/g, (_, a) => a + esc(f.descricao));
  if (f.site) h = troca(h, 'property="og:image" content="icone-180.png"', `property="og:image" content="${f.site}/icone-180.png"`);
  if (!supabase?.url) h = h.replace(/<script id="sb-lib"[^>]*><\/script>\n?/, "").replace(/<\/body>\s*<\/html>\s*$/, () => BIBS.map(x => `<script type="text/plain" id="bib-${x}">${rd(x)}</script>\n`).join("") + "</body>\n</html>\n"); // sem base: um só ficheiro, que se pode copiar ou oferecer
  return h;
}
export const cabecalhos = f => { const u = f.supabase?.url, s = rd("vercel.json"); return u ? s.split("https://__SUPABASE__ wss://__SUPABASE__").join(`${u} ${u.replace("https", "wss")}`) : s.split(" https://__SUPABASE__ wss://__SUPABASE__").join("") };
export const base = f => `-- Instalação completa numa base NOVA e vazia. Corre tudo ou nada; numa base que já tenha uma árvore, para sem mudar nada.
begin;
do $$ begin if to_regclass('public.tree') is not null then raise exception 'Esta base já tem uma árvore. Nada foi mudado.'; end if; end $$;
${ORDEM.map(x => `-- ===== ${x}.sql =====\n` + rd(`supabase/${x}.sql`)).join("\n")}
-- ===== quem manda na árvore =====
insert into public.members(email, role, name) values (${q(f.dono.email.trim().toLowerCase())}, 'admin', ${q(f.dono.nome || "")});
insert into public.tree_owner values (${q(f.dono.email.trim().toLowerCase())});
commit;
`;
export const relogio = f => rd("supabase/avisos-relogio.sql").replace("__SUPABASE_URL__", f.supabase.url);
// As funções de email com os valores desta família já escritos; a palavra-passe fica sempre nos segredos do Supabase.
// «segredoGmail» é opcional: outro nome para esse segredo, se não for ARVORE_GMAIL_PASS.
export function funcao(f, qual) {
  const v = (s, n, x) => x ? troca(s, `Deno.env.get("${n}") || "`, `Deno.env.get("${n}") || ${JSON.stringify(x)} || "`) : s; let t = rd(`supabase/functions/${qual}/index.ts`);
  t = v(t, "ARVORE_GMAIL", f.dono.email.trim().toLowerCase()); t = v(t, "ARVORE_SITE", f.site); t = v(t, "ARVORE_NOME", qual === "arvore-enviar" ? f.dono.nome || f.nome : f.nome);
  if (f.segredoGmail) { if (!/^[A-Z][A-Z0-9_]*$/.test(f.segredoGmail)) throw Error("«segredoGmail» é o nome do segredo, nunca a palavra-passe."); t = troca(t, 'Deno.env.get("ARVORE_GMAIL_PASS") ||', `Deno.env.get("ARVORE_GMAIL_PASS") || Deno.env.get("${f.segredoGmail}") ||`) }
  return t;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ex = process.argv[2] === "--exemplo", ficha = ex ? join(aqui, "exemplos/familia.json") : process.argv[2] || "familia.json", sai = process.argv[3] || (ex ? "demonstracao" : ".");
  if (!existsSync(ficha)) { console.error(`Não encontrei ${ficha}. Copie familia.example.json para familia.json e preencha.`); process.exit(1) }
  const f = JSON.parse(readFileSync(ficha, "utf8")), E = confere(f); if (E.length) { console.error(E.join("\n")); process.exit(1) }
  const pub = join(sai, "publicar"); mkdirSync(pub, { recursive: true });
  let h = pagina(f); if (ex) h = troca(h, '<script id="seed" type="application/json">{}</script>', `<script id="seed" type="application/json">${rd("exemplos/arvore.json").replace(/</g, "\\u003c")}</script>`);
  writeFileSync(join(pub, "index.html"), h); writeFileSync(join(pub, "vercel.json"), cabecalhos(f));
  for (const x of [...BIBS, "icone.svg", "icone-180.png"]) copyFileSync(join(aqui, x), join(pub, x));
  if (f.supabase?.url) { writeFileSync(join(sai, "instalar.sql"), base(f)); writeFileSync(join(sai, "avisos-relogio.sql"), relogio(f));
    for (const x of ["arvore-enviar", "arvore-avisos"]) { mkdirSync(join(sai, "funcoes", x), { recursive: true }); writeFileSync(join(sai, "funcoes", x, "index.ts"), funcao(f, x)) }
    copyFileSync(join(aqui, "supabase/functions/arvore-avisos/mensagem.js"), join(sai, "funcoes/arvore-avisos/mensagem.js")) }
  console.log(`«${f.nome}» pronta: ${pub}/ (o site)${f.supabase?.url ? " e instalar.sql (a base de dados)" : ". Sem base: funciona só neste aparelho"}.`);
}
