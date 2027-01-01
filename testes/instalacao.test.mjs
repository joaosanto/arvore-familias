// node testes/instalacao.test.mjs <pasta com @electric-sql/pglite>  — monta uma família inventada, instala-a numa base nova e confirma quem vê o quê
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
import { base, pagina, cabecalhos, confere } from "../montar.mjs";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8"); let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FALHOU", t) } };
const f = { nome: "Família </script> Teste", site: "https://arvore.exemplo.pt", supabase: { url: "https://exemplo.supabase.co", key: "sb_publishable_teste" }, dono: { nome: "D'Ana", email: "Dono@Exemplo.pt" }, terras: [["vila ficticia", "Vila Fictícia", 39.5, -8]] };
ok(!confere(f).length, "configuração certa: " + confere(f)); ok(confere({ ...f, supabase: { ...f.supabase, key: "sb_secret_" + "x".repeat(20) } }).some(x => x.startsWith("PARE")), "recusa chaves secretas");
ok(confere({ ...f, dono: {} }).length && confere({ ...f, terras: [["Évora", "x", 1, 2]] }).length && confere({ ...f, nome: "" }).length, "recusa configurações com erros");
const h = pagina(f); ok(!/dono@exemplo/i.test(h), "o email do dono não vai na página"); ok(h.includes('{"nome":"Família \\u003c/script> Teste"') && h.includes("<title>Família &lt;/script&gt; Teste</title>"), "nome com sinais não parte a página");
ok(cabecalhos(f).includes("connect-src 'self' https://exemplo.supabase.co wss://exemplo.supabase.co;") && !cabecalhos({ nome: "x" }).includes("__"), "ligações permitidas"); JSON.parse(cabecalhos(f));
const db = new PGlite(); await db.exec(rd("testes/supabase-fingido.sql")); await db.exec(base(f));
const as = async (who, sql, a = []) => { await db.exec(`select set_config('request.jwt.claims','${who ? JSON.stringify({ email: who }) : ""}',false); set role ${who ? "authenticated" : "anon"}`); try { return (await db.query(sql, a)).rows } catch (e) { return { err: e.message } } finally { await db.exec("reset role") } };
const T = (await db.query("select relname t, relrowsecurity r from pg_class where relnamespace='public'::regnamespace and relkind='r'")).rows;
ok(T.length > 20 && T.every(x => x.r), "todas as tabelas protegidas: " + T.filter(x => !x.r).map(x => x.t));
for (const { t } of T) ok((await as(null, `select * from public.${t}`)).err, "sem conta não lê " + t);
for (const { t } of T) { const r = await as("estranho@x.pt", `select * from public.${t}`); ok(r.err || !r.length, "conta por autorizar não lê " + t) }
ok((await as("dono@exemplo.pt", "select my_role() r, can_revert() c"))[0]?.r === "admin" && (await as("dono@exemplo.pt", "select can_revert() c"))[0].c === true, "o dono manda");
const s = await as("dono@exemplo.pt", "select save_tree($1,0,1) r", [{ people: { eu: { id: "eu", given: "Ana", surname: "Exemplo", sex: "F", spouses: [] } }, marriages: {} }]); ok(Number(s[0]?.r) === 1, "gravar a primeira pessoa " + JSON.stringify(s));
ok((await as("estranho@x.pt", "select * from tree")).length === 0 && (await as("estranho@x.pt", "update tree set data='{}' returning id")).length === 0, "estranhos não veem nem mudam");
const outra = await db.exec(base(f)).then(() => null, e => e.message); await db.exec("rollback"); ok(/já tem uma árvore/.test(outra || "") && (await db.query("select data->'people'->'eu'->>'given' g from tree")).rows[0].g === "Ana", "instalar por cima não muda nada");
console.log(bad ? `${bad} de ${n} falharam` : `${n} verificações certas`); process.exit(bad ? 1 : 0);
