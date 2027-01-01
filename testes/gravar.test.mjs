// node testes/gravar.test.mjs <pasta com @electric-sql/pglite>  — save_changes tem de dar o mesmo que save_tree e juntar o que duas pessoas mudam. Nomes inventados
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const rd = f => readFileSync(new URL(f, import.meta.url), "utf8"); let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FALHOU", t) } };
const db = new PGlite(); await db.exec(rd("base_antes.sql")); for (const f of ["pedidos", "acessos", "aceitar-tudo", "email-pedidos", "registo", "repor", "avisos", "poupar", "mais-leve", "mais-tempo", "gravar-so-o-que-mudou"]) await db.exec(rd("../supabase/" + f + ".sql"));
const P = (id, x = {}) => ({ id, given: "Pessoa " + id, surname: "Exemplo", sex: "F", birth: null, death: null, father: null, mother: null, spouses: [], notes: "Assento inventado. ".repeat(33), ...x });
const people = {}; for (let i = 0; i < 7300; i++) people["p" + i] = P("p" + i); const marriages = { "p1|p2": { date: "1920", place: "" }, "p3|p4": { date: "1930", place: "" } }, base = { people, marriages, outro: 1 };
await db.exec("insert into members(email,role) values ('ed@x.pt','editor'),('ad@x.pt','admin'),('ve@x.pt','viewer')");
const quem = (e, r = "authenticated") => db.exec(`reset role; select set_config('request.jwt.claims','${e ? JSON.stringify({ email: e }) : ""}',false); set role ${r}`);
const repoe = async () => { await db.exec("reset role; delete from change_log; delete from tree_history; delete from tree"); await db.query("insert into tree(id,data,rev) values (1,$1,5)", [base]) };
const le = async () => { await db.exec("reset role"); return (await db.query("select data,rev,updated_by from tree")).rows[0] }, log = async () => (await db.query("select kind,person_id,person_name,fields,email,undo from change_log order by person_id,kind,undo::text")).rows;
const grava = async (s, w, r) => (await db.query("select save_changes($1,$2,$3) r", [s, w, r])).rows[0].r, falha = async f => { try { await f(); return "" } catch (e) { return e.message } };
const norm = v => Array.isArray(v) ? v.map(norm) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, norm(v[k])])) : v, igual = (a, b) => JSON.stringify(norm(a)) === JSON.stringify(norm(b));
const p7 = { ...people.p7, given: "Mudou", father: "novo" }, novo = P("novo", { sex: "M" }), cas = { date: "1940", place: "Vila" };
const set = { people: { p7, novo, p9: null }, marriages: { "p1|p2": cas, "p3|p4": null } }, was = { people: { p7: people.p7, novo: null, p9: people.p9 }, marriages: { "p1|p2": marriages["p1|p2"], "p3|p4": marriages["p3|p4"] } };
// igual a gravar tudo, também no registo
const cheio = { people: { ...people, p7, novo }, marriages: { "p1|p2": cas }, outro: 1 }; delete cheio.people.p9;
await repoe(); await quem("ed@x.pt"); let t = performance.now(); await db.query("select save_tree($1,5,6)", [cheio]); const ta = performance.now() - t, a = await le(), la = await log();
await repoe(); await quem("ed@x.pt"); t = performance.now(); const r1 = await grava(set, was, 5); const tb = performance.now() - t, b = await le(), lb = await log();
ok(igual(a.data, b.data), "mesma árvore"); ok(la.length === 5 && igual(la, lb), "mesmo registo " + la.length + "/" + lb.length); ok(b.updated_by === "ed@x.pt" && +b.rev === r1.rev && r1.rev > 5 && !r1.juntou, "revisão e autoria");
console.log("tudo", Math.round(ta), "ms; só o que mudou", Math.round(tb), "ms; enviado", JSON.stringify(cheio).length, "contra", JSON.stringify([set, was]).length);
// outra pessoa gravou entretanto (revisão antiga 5)
await quem("ad@x.pt"); const r2 = await grava({ people: { p20: { ...people.p20, given: "Outro" } } }, { people: { p20: people.p20 } }, 5); ok(r2.juntou && r2.rev > r1.rev, "junta fichas diferentes");
let c = await le(); ok(c.data.people.p20.given === "Outro" && c.data.people.p7.given === "Mudou" && c.data.people.novo && !c.data.people.p9 && c.data.outro === 1, "ficam as duas alterações");
await quem("ad@x.pt"); ok((await grava({ people: { p7: { ...people.p7, given: "Por cima" } } }, { people: { p7: people.p7 } }, 5)).rev === -1, "a mesma ficha não se tapa"); ok(igual((await le()).data, c.data), "e nada muda");
await quem("ad@x.pt"); ok((await grava({ people: { p9: { ...people.p9, given: "Volta" } } }, { people: { p9: people.p9 } }, 5)).rev === -1, "ficha retirada por outra pessoa não volta sozinha");
ok((await grava({ people: { novo: P("novo") } }, { people: { novo: null } }, 5)).rev === -1, "novo com número já usado"); ok((await grava({ marriages: { "p1|p2": cas } }, { marriages: { "p1|p2": marriages["p1|p2"] } }, 5)).rev === -1, "o mesmo casamento");
// quem não pode
await quem("ve@x.pt"); ok(/permissão/.test(await falha(() => grava({ people: { p1: null } }, { people: { p1: people.p1 } }, c.rev))), "quem só vê não grava"); await quem("xx@x.pt"); ok(/permissão/.test(await falha(() => grava({}, {}, 5))), "conta desconhecida não grava");
await quem("", "anon"); ok(/permission denied/.test(await falha(() => grava({}, {}, 5))), "sem conta não chama"); await quem("ed@x.pt"); ok(/inválido/.test(await falha(() => grava([], {}, 5))), "pedido estragado"); ok(igual((await le()).data, c.data), "nada mudou");
console.log(bad ? bad + " falhas em " + n : n + " verificações certas"); process.exit(bad ? 1 : 0);
