// node testes/acessos.test.mjs <pasta com @electric-sql/pglite>  — testa supabase/acessos.sql numa base temporária, com nomes inventados
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const rd = f => readFileSync(new URL(f, import.meta.url), "utf8"), db = new PGlite();
for (const f of ["base_antes.sql", "../supabase/pedidos.sql", "../supabase/acessos.sql"]) try { await db.exec(rd(f)) } catch (e) { console.log(f, e.message); process.exit(1) }
const N = 6600, people = {}; for (let i = 0; i < N; i++) people["p" + i] = { id: "p" + i, given: "Pessoa " + i, surname: "Exemplo", sex: "U", birth: { date: "1900", place: "Lugar " + i }, death: null, father: null, mother: null, spouses: [], notes: "nota ".repeat(8) };
await db.query("insert into tree(id,data,rev) values (1,$1,1)", [{ people, marriages: {} }]);
await db.exec(`insert into members(email,role,name) values ('dono@x.pt','admin','Dono'),('edita@x.pt','editor','Edita'),('ver@x.pt','viewer','Ver');
 insert into guest_links(token,label,can_suggest,trusted) values ('ped','Primos',true,true); insert into guest_links(token,revoked) values ('fora',true); update tree_settings set auto_accept=true;`);
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FALHOU", t) } };
const as = async (who, sql, a = []) => { await db.exec(`select set_config('request.jwt.claims','${who ? JSON.stringify({ email: who }) : ""}',false); set role ${who ? "authenticated" : "anon"}`); try { return (await db.query(sql, a)).rows } catch (e) { return { err: e.message } } finally { await db.exec("reset role") } };
const one = async (...a) => { const r = await as(...a); return r.err ? r : Object.values(r[0])[0] };
const act = async (w = "true") => (await db.query(`select * from activity where ${w} order by id`)).rows;
const log = (who, a, p = null, t = null) => one(who, "select log_activity($1,$2,$3)", [a, p, t]);
const save = async (who, f) => { const t = (await db.query("select data,rev from tree")).rows[0]; f(t.data.people); const s = performance.now(); const r = await one(who, "select save_tree($1,$2,$3)", [t.data, t.rev, +t.rev + 1]); return { r, ms: performance.now() - s } };

ok(await log("ver@x.pt", "entrou") === true && await log("ver@x.pt", "entrou") === false, "entrada, sem repetir");
ok((await db.query("select last_seen from members where email='ver@x.pt'")).rows[0].last_seen, "última visita");
ok(await log("ver@x.pt", "pessoa", "p5") === true && (await db.query("select person_id from members where email='ver@x.pt'")).rows[0].person_id === "p5", "quem sou eu");
ok((await act("action='pessoa'"))[0].detail.pessoa === "Pessoa 5 Exemplo", "nome da pessoa");
await log("ver@x.pt", "html"); ok((await act("action='html'"))[0].detail.pessoa === "Pessoa 5 Exemplo", "cópia com nome");
await log("ver@x.pt", "pessoa", "inventada"); ok((await db.query("select person_id from members where email='ver@x.pt'")).rows[0].person_id === null, "pessoa que não existe não fica");
ok((await log("ver@x.pt", "alterou")).err && (await log("ver@x.pt", null)).err, "ações inventadas");
ok(await log("estranho@x.pt", "entrou") === false && await log(null, "entrou") === false && await log(null, "entrou", null, "fora") === false, "quem não tem acesso não regista");
ok(await log(null, "entrou", "p1", "ped") === true && await log(null, "entrou", "p2", "ped") === true && await log(null, "entrou", "p2", "ped") === false, "convidados pelo mesmo link");
ok((await act("link_token='ped'"))[0].via === "Primos", "nome do link");
for (const w of ["ver@x.pt", "edita@x.pt", "estranho@x.pt"]) ok((await as(w, "select * from activity")).length === 0, "só o administrador lê: " + w);
ok((await as(null, "select * from activity")).err && (await as(null, "select * from access_requests")).err, "anónimo não lê");
ok((await as("dono@x.pt", "select * from activity")).length > 0, "administrador lê");
ok((await as("dono@x.pt", "insert into activity(action) values('html')")).err && (await as("dono@x.pt", "delete from activity")).err && (await as("edita@x.pt", "update activity set name='x'")).err, "ninguém escreve nem apaga");
ok((await one("dono@x.pt", "select arv_name('p1')")).err && (await one(null, "select arv_act_change('x','novo','{\"a\":\"b\"}')")).err, "funções internas fechadas");
ok((await as("ver@x.pt", "update members set role='admin'")).length === 0 && (await db.query("select role from members where email='ver@x.pt'")).rows[0].role === "viewer", "não muda o próprio acesso");

const s1 = await save("edita@x.pt", p => { p.nova = { ...p.p1, id: "nova", given: "Nova" }; p.p3.given = "Mudada" });
await save("edita@x.pt", p => { p.nova.given = "Novinha"; delete p.p9 });
const ch = await act("action='alterou'"); ok(ch.length === 1 && ch[0].email === "edita@x.pt" && ch[0].detail.novo.nova && ch[0].detail.mudou.p3 === "Mudada Exemplo" && !ch[0].detail.mudou.nova && ch[0].detail.saiu.p9, "alterações juntas " + JSON.stringify(ch));
ok(s1.ms < 1500, "gravação lenta " + s1.ms); console.log("gravar com 6600 pessoas:", Math.round(s1.ms), "ms");
await as("edita@x.pt", "insert into photos(person_id,data) values('p4','x')"); ok((await act("action='alterou'"))[0].detail.foto.p4 === "Pessoa 4 Exemplo", "fotografia");
await save("dono@x.pt", p => { for (let i = 10; i < 510; i++) p["p" + i].notes = "outra" }); const big = (await act("email='dono@x.pt' and action='alterou'"))[0]; ok(Object.keys(big.detail.mudou).length === 100 && big.detail.mais, "no máximo 100 nomes");
await db.exec("update tree set rev=rev+1"); ok((await act("action='alterou'")).length === 2, "só dados contam");
const q = await one(null, "select guest_request('ped','Prima Rita','edit','p20',$1,'')", [{ "death.place": "Leiria", "birth.place": "X" }]); ok(q.status, "pedido");
const pd = (await act("action='pedido'"))[0]; ok(pd.name === "Prima Rita" && pd.via === "Primos" && pd.detail.sobre === "Pessoa 20 Exemplo", "pedido no registo");
ok((await one(null, "select guest_request('ped','Prima Rita','edit','p21',$1,'')", [{ "death.place": "Leiria" }])).status === "aceite" && (await act("email='regra automática'")).length === 1, "regra automática no registo");

ok((await one(null, "select ask_access('A','b')")).err, "pedir acesso exige conta");
ok(await one("novo@x.pt", "select ask_access('Rita Exemplo','neta da Ana')") === "pendente" && await one("novo@x.pt", "select ask_access('Rita E.','')") === "pendente" && (await act("action='acesso'")).length === 1, "pedir acesso");
ok((await as("novo@x.pt", "select * from access_requests")).length === 1 && (await as("outro@x.pt", "select * from access_requests")).length === 0 && (await as("edita@x.pt", "select * from access_requests")).length === 0, "quem vê os pedidos de acesso");
ok((await one("novo@x.pt", "select decide_access('novo@x.pt','editor')")).err && (await one("edita@x.pt", "select decide_access('novo@x.pt','viewer')")).err && (await one(null, "select decide_access('novo@x.pt','viewer')")).err, "só o administrador autoriza");
ok((await one("dono@x.pt", "select decide_access('novo@x.pt','admin')")).err, "não cria administradores por aqui");
ok(await one("dono@x.pt", "select decide_access('novo@x.pt','viewer')") === "aceite" && await one("novo@x.pt", "select my_role()") === "viewer" && await one("dono@x.pt", "select decide_access('novo@x.pt','viewer')") === "ja", "autorizar");
await one("mau@x.pt", "select ask_access('Mau','')"); await one("dono@x.pt", "select decide_access('mau@x.pt',null)"); ok(await one("mau@x.pt", "select ask_access('Mau','outra vez')") === "recusado", "recusado não reabre");
ok((await one("novo2@x.pt", "select ask_access('  ','')")).err, "nome obrigatório");
await db.exec("insert into activity(action,email,at) values('entrou','velho@x.pt',now()-interval '13 months')"); await log("dono@x.pt", "json"); ok((await act("email='velho@x.pt'")).length === 0, "guarda um ano");
await db.exec("alter table activity rename to activity_x"); ok((await save("edita@x.pt", p => { p.p7.given = "Z" })).r > 0, "o registo avariado não impede gravar");
console.log(bad ? bad + " falhas em " + n : n + " verificações certas"); process.exit(bad ? 1 : 0);
