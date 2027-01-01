// node testes/base.test.mjs <pasta com @electric-sql/pglite>  — testa supabase/pedidos.sql numa base temporária, com nomes inventados
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const here = new URL(".", import.meta.url), rd = f => readFileSync(new URL(f, here), "utf8");
const db = new PGlite(); for (const f of ["base_antes.sql", "../supabase/pedidos.sql"]) try { await db.exec(rd(f)) } catch (e) { console.log(f, e.message, "perto de:", rd(f).slice(Math.max(0, (+e.position || 0) - 80), (+e.position || 0) + 60)); process.exit(1) }
const P = (id, o = {}) => ({ id, given: id, surname: "Exemplo", sex: "U", birth: null, death: null, father: null, mother: null, spouses: [], notes: "", ...o });
const ppl = { avo: P("avo", { sex: "M", birth: { date: "1880", place: "" }, death: { date: "", place: "" }, notes: "antiga" }),
  pai: P("pai", { sex: "M", father: "avo", spouses: ["mae"], birth: { date: "", place: "" }, death: { date: "", place: "" } }), mae: P("mae", { sex: "F", spouses: ["pai"], birth: { date: "3 MAR 1950", place: "Leiria" }, notes: "segredo" }),
  eu: P("eu", { sex: "M", father: "pai", mother: "mae", birth: { date: "5 MAY 1980", place: "" } }) };
await db.query("insert into tree(id,data,rev) values (1,$1,1)", [{ people: ppl, marriages: { "mae|pai": { date: "1 JAN 1975", place: "Leiria" } } }]);
await db.exec(`insert into members(email,role,name) values ('dono@x.pt','admin','Dono'),('tia@x.pt','approver','Tia'),('ver@x.pt','viewer','Ver');
 insert into guest_links(token,can_suggest,trusted) values ('ped',true,false),('conf',true,true),('so',false,false); insert into guest_links(token,can_suggest,hide_living,revoked) values ('fora',true,false,true),('tudo',false,false,false);`);
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FALHOU", t) } };
const as = async (who, sql, args = []) => { const role = who ? "authenticated" : "anon"; await db.exec(`select set_config('request.jwt.claims','${who ? JSON.stringify({ email: who }) : ""}',false); set role ${role}`); try { return (await db.query(sql, args)).rows } catch (e) { return { err: e.message } } finally { await db.exec("reset role") } };
const one = async (...a) => { const r = await as(...a); return r.err ? r : Object.values(r[0])[0] };
const tree = async () => (await db.query("select data,rev from tree")).rows[0], people = async () => (await tree()).data.people;
const ask = (t, kind, id, pl, name = "Primo") => one(null, "select guest_request($1,$2,$3,$4,$5,$6)", [t, name, kind, id, pl, "bilhete"]);
const dec = async (who, id, f, rev) => one(who, "select decide_request($1,$2,$3,$4)", [id, f, "obrigado", rev ?? (await tree()).rev]);

const g = await one(null, "select guest_tree('ped')");
ok(g.can_suggest && g.data.people.mae.birth.date === "1950" && g.data.people.mae.notes === "" && g.data.people.avo.notes === "antiga", "esconder vivos");
ok(g.data.marriages["mae|pai"].date === "1975" && !JSON.stringify(g).includes("segredo"), "casamento só ano");
ok((await one(null, "select guest_tree('tudo')")).data.people.mae.notes === "segredo", "mostrar vivos");
ok(await one(null, "select guest_tree('fora')") === null, "link desativado");
ok((await ask("so", "edit", "avo", { given: "X" })).err && (await ask("fora", "edit", "avo", { given: "X" })).err, "links sem pedidos");
ok((await as(null, "select * from change_requests")).err && (await as(null, "select * from tree")).err && (await as(null, "select arv_year('1')")).err, "anónimo sem acesso direto");
ok((await one(null, "select member_request('edit','avo','{}','')")).err, "anónimo não é membro");
ok((await as("dono@x.pt", "insert into change_requests(kind,person_id,payload,by_name) values('text','avo','{}','x')")).err, "ninguém escreve direto");
ok((await one("dono@x.pt", "select arv_year('1900')")).err, "funções internas fechadas");

const a = await ask("ped", "edit", "avo", { given: "Joaquim", "death.date": "1950", notes: "nova", sex: "M" });
ok(a.status === "pendente" && (await people()).avo.given === "avo", "pedido não muda a árvore");
ok((await as("ver@x.pt", "select * from change_requests")).length === 0 && (await as("tia@x.pt", "select * from change_requests")).length === 1, "quem vê os pedidos");
ok((await dec("ver@x.pt", a.id, ["given"])).err && (await one(null, "select decide_request(null,null,null,null)")).err, "quem não pode decidir");
ok((await dec("tia@x.pt", a.id, ["given"], 0)).status === "mudou", "árvore mudou entretanto");
const r = await dec("tia@x.pt", a.id, ["given", "notes"]); let p = (await people()).avo;
ok(r.status === "parcial" && p.given === "Joaquim" && p.notes === "antiga\nnova" && p.death.date === "", "aceitar parte " + JSON.stringify(r));
ok((await dec("dono@x.pt", a.id, ["given"])).status === "ja", "não decide duas vezes");
ok((await one(null, "select guest_request_status('ped',$1)", [[a.id]]))[0].status === "parcial" && (await one(null, "select guest_request_status('conf',$1)", [[a.id]])).length === 0, "resposta ao convidado");
ok((await db.query("select count(*)::int n from tree_history")).rows[0].n === 1, "cópia antes de mudar");
const b = await ask("ped", "edit", "mae", { "birth.date": "3 MAR 1950" }); ok(b.status === "pendente", "não revela data de vivo");
ok((await dec("dono@x.pt", b.id, [])).status === "recusado", "recusar");
ok((await as("tia@x.pt", "update tree set rev=5 returning rev")).length === 0, "quem aprova não edita");

const e1 = await ask("conf", "edit", "pai", { "birth.date": "1915" }); ok(e1.status === "pendente", "regra desligada");
await dec("dono@x.pt", e1.id, []);
ok((await as("tia@x.pt", "update tree_settings set auto_accept=true returning id")).length === 0, "só o administrador liga a regra");
ok((await as("dono@x.pt", "update tree_settings set auto_accept=true returning id")).length === 1, "ligar regra");
ok((await ask("ped", "edit", "pai", { "birth.date": "1915" })).status === "pendente", "regra só para confiança");
ok((await ask("conf", "edit", "pai", { "birth.date": "1885" })).status === "pendente", "regra: pai com 5 anos");
ok((await ask("conf", "edit", "pai", { "birth.date": "há muito" })).status === "pendente", "regra: data ilegível");
ok((await ask("conf", "edit", "pai", { "birth.date": "1915", given: "Outro" })).status === "pendente", "regra: não muda o que existe");
ok((await ask("conf", "edit", "pai", { "birth.date": "1915", "birth.place": "Leiria" })).status === "aceite" && (await people()).pai.birth.date === "1915", "regra aceita campo vazio");
ok((await ask("conf", "add", "avo", { rel: "spouse", given: "Rosa" })).status === "pendente", "regra nunca acrescenta pessoas");
const J = "data:image/jpeg;base64,AAAA";
ok((await ask("conf", "edit", "avo", { photo: J })).status === "aceite" && (await ask("conf", "edit", "avo", { photo: J + "BBBB" })).status === "pendente", "foto: só se não houver");
ok((await ask("ped", "edit", "avo", { photo: "javascript:alert(1)" })).err && (await ask("ped", "edit", "avo", { photo: 'data:image/jpeg;base64,A" onerror="x' })).err && (await ask("ped", "edit", "avo", { father: "eu" })).err, "entradas maliciosas");
ok((await ask("ped", "edit", "nao", { given: "X" })).err && (await ask("ped", "edit", "avo", {})).err && (await ask("ped", "edit", "avo", { given: "X" }, " ")).err, "pedidos vazios");

const c = await ask("ped", "add", "avo", { rel: "father", given: "Manuel", "birth.date": "1850" }); await dec("tia@x.pt", c.id, ["given", "birth.date"]);
let q = await people(); const nid = q.avo.father; ok(nid && q[nid].given === "Manuel" && q[nid].sex === "M", "acrescentar pai");
const c2 = await ask("ped", "add", "avo", { rel: "father", given: "Outro" }); ok((await dec("tia@x.pt", c2.id, ["given"])).err, "não troca o pai");
const d = await ask("ped", "add", "avo", { rel: "mother", given: "Ana" }); await dec("tia@x.pt", d.id, ["given"]); q = await people();
ok(q[q.avo.mother].spouses[0] === nid && q[nid].spouses[0] === q.avo.mother, "mãe fica casada com o pai");
const f = await ask("ped", "add", "pai", { rel: "child", given: "Rita", sex: "F" }); await dec("tia@x.pt", f.id, ["given", "sex"]); q = await people();
const rita = Object.values(q).find(x => x.given === "Rita"); ok(rita.father === "pai" && rita.mother === "mae" && rita.sex === "F", "acrescentar filha");
const h = await ask("ped", "text", "eu", { text: "os pais estão trocados" }); ok((await dec("dono@x.pt", h.id, ["text"])).status === "aceite", "recado");
ok((await one("ver@x.pt", "select member_request('edit','avo','{\"birth.place\":\"Batalha\"}','')")).status === "pendente", "pedido com conta");
let err; for (let i = 0; i < 45 && !err; i++) err = (await ask("ped", "text", "eu", { text: "r" + i })).err; ok(/muitos pedidos/.test(err || ""), "limite de pedidos");
console.log(`${n - bad}/${n} certos`); process.exit(bad ? 1 : 0);
