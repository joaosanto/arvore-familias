// node testes/recortes.test.mjs <pasta com @electric-sql/pglite>  — testa supabase/recortes.sql numa base temporária, com nomes inventados
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const rd = f => readFileSync(new URL(f, import.meta.url), "utf8"), db = new PGlite(); await db.exec(rd("base_antes.sql"));
for (const f of ["pedidos", "acessos", "aceitar-tudo", "email-pedidos", "registo", "repor", "avisos", "poupar", "mais-leve", "enquadramento", "fotos-melhoradas", "recortes"]) await db.exec(rd("../supabase/" + f + ".sql"));
await db.query("insert into tree(id,data,rev) values (1,$1,1)", [{ people: { a: { id: "a", given: "Ana" }, b: { id: "b", given: "Rui" } }, marriages: {} }]);
const O = "data:image/jpeg;base64,AAAA", N = "data:image/jpeg;base64,BBBB", M = "data:image/webp;base64,MMMM";
await db.exec(`insert into photos(person_id,data) values ('a','${O}'),('b','${O}'); insert into members(email,role,name) values ('dono@x.pt','admin','D'),('ver@x.pt','viewer','V');
 insert into guest_links(token,label,can_suggest,trusted) values ('bom','Primos',false,false); insert into guest_links(token,revoked) values ('fora',true); insert into guest_links(token,expires_at) values ('velho',now()-interval '1 day');
 insert into photo_masks(person_id,de,data,cara) values ('a',left(md5('${O}'),12),'${M}',.4),('b',left(md5('${N}'),12),'${M}',.5)`);
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FALHOU", t) } };
const as = async (who, sql, a = []) => { await db.exec(`select set_config('request.jwt.claims','${who ? JSON.stringify({ email: who }) : ""}',false); set role ${who ? "authenticated" : "anon"}`); try { return (await db.query(sql, a)).rows } catch (e) { return { err: e.message } } finally { await db.exec("reset role") } };
const le = async (who, t = null) => { const r = await as(who, "select fotos_recortes($1,array['a','b']) x", [t]); return r.err ? r : r[0].x };
for (const [w, t] of [["dono@x.pt", null], ["ver@x.pt", null], [null, "bom"]]) { const r = await le(w, t); ok(r.a && r.a.m === M && r.a.h > .39 && r.a.h < .41 && !r.b, "recebe só a máscara certa: " + w + t) }
for (const [w, t] of [[null, null], [null, "fora"], [null, "velho"], ["nada@x.pt", null]]) ok(await le(w, t) === null, "sem acesso: " + w + t);
for (const w of ["dono@x.pt", null]) ok((await as(w, "select * from photo_masks")).err && (await as(w, "delete from photo_masks")).err && (await as(w, "update photo_masks set cara=.9")).err, "ninguém mexe na tabela à mão: " + w);
await db.exec(`insert into photo_better(person_id,de,data,r) values ('a',left(md5('${O}'),12),'${N}',1),('b',left(md5('${O}'),12),'${N}',1)`);
let r = await le("ver@x.pt"); ok(!r.a && r.b, "com a melhorada à vista, só serve a máscara da melhorada");
await db.exec("update photo_better set usar=false"); r = await le("ver@x.pt"); ok(r.a && !r.b, "de volta à original, serve a da original");
await db.exec("update photos set data='data:image/jpeg;base64,CCCC' where person_id='a'"); ok(!(await le("ver@x.pt")).a, "fotografia trocada: a máscara antiga não aparece");
for (const d of ["javascript:1", "data:image/svg+xml;base64,AAAA"]) { let e = 0; try { await db.query("update photo_masks set data=$1", [d]) } catch { e = 1 } ok(e, "só imagens: " + d) }
await db.exec(`update photos set data='${O}' where person_id='a'`);
const L = de => JSON.stringify([{ id: "a", de, m: M, h: .3 }]), g = (w, de) => as(w, "select fotos_recortes_guardar($1::jsonb) n", [L(de)]), certa = (await db.query("select left(md5(data),12) h from photos where person_id='a'")).rows[0].h;
for (const w of ["ver@x.pt", "nada@x.pt", null]) ok((await g(w, certa)).err, "não pode gravar: " + w);
ok((await g("dono@x.pt", "000000000000"))[0].n === 0, "marca errada não entra"); ok((await g("dono@x.pt", certa))[0].n === 1 && Math.abs((await le("ver@x.pt")).a.h - .3) < .001, "quem administra grava");
console.log(bad ? `${bad} de ${n} falharam` : `${n} certos`); process.exit(bad ? 1 : 0);
