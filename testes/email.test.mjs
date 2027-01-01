// node testes/email.test.mjs <pasta com @electric-sql/pglite>  — quem pode enviar emails, para quem e quantos. Nomes inventados; não envia nada
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const rd = f => readFileSync(new URL(f, import.meta.url), "utf8"), db = new PGlite(); await db.exec(rd("base_antes.sql"));
for (const f of ["pedidos", "acessos", "aceitar-tudo", "email-pedidos", "registo", "repor", "enviar-email"]) await db.exec(rd("../supabase/" + f + ".sql"));
await db.exec(`insert into tree_owner values ('dono@x.pt'); insert into members(email,role) values ('dono@x.pt','admin'),('outro@x.pt','admin'),('ed@x.pt','editor'); insert into access_requests(email,name) values ('novo@x.pt','Novo');
 insert into change_requests(kind,person_id,person_name,payload,by_name,contact_email) values ('text','a','Ana','{"text":"x"}','Eva','Eva@x.pt')`);
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FALHOU", t) } };
const as = async (w, s, a = []) => { await db.exec(`select set_config('request.jwt.claims','${w ? JSON.stringify({ email: w }) : ""}',false); set role ${w ? "authenticated" : "anon"}`); try { return Object.values((await db.query(s, a)).rows[0] || {})[0] } catch (e) { return { err: e.message } } finally { await db.exec("reset role") } }, m = (w, p, t = "convite") => as(w, "select mail_begin($1,$2)", [p, t]);
for (const p of ["ed@x.pt", "novo@x.pt", " EVA@x.pt "]) ok(+(await m("dono@x.pt", p)) > 0, "conhecido " + p); for (const w of ["outro@x.pt", "ed@x.pt", "fora@x.pt", null]) ok((await m(w, "ed@x.pt")).err, "não envia " + w);
for (const p of ["estranho@x.pt", "", null]) ok((await m("dono@x.pt", p)).err, "desconhecido " + p); ok((await m("dono@x.pt", "ed@x.pt", "outro")).err, "tipo");
ok((await as("ed@x.pt", "select mail_done(1)")).err, "marcar só o dono"); await as("dono@x.pt", "select mail_done(1)"); ok((await db.query("select enviado from mail_sent where id=1")).rows[0].enviado, "marca"); ok((await as("dono@x.pt", "select * from mail_sent")).err, "a lista não se lê");
await db.exec("insert into mail_sent(para,tipo) select 'ed@x.pt','convite' from generate_series(1,57)"); ok(/amanhã/.test((await m("dono@x.pt", "ed@x.pt")).err), "limite do dia");
console.log(bad ? `${bad} falhas em ${n}` : `${n} verificações certas`); process.exit(bad ? 1 : 0);
