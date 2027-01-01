// node testes/aceitar-tudo.test.mjs <pasta com @electric-sql/pglite>  — testa supabase/aceitar-tudo.sql, com nomes inventados
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const rd = f => readFileSync(new URL(f, import.meta.url), "utf8"), db = new PGlite();
for (const f of ["base_antes.sql", "../supabase/pedidos.sql", "../supabase/acessos.sql", "../supabase/aceitar-tudo.sql", "../supabase/email-pedidos.sql"]) try { await db.exec(rd(f)) } catch (e) { console.log(f, e.message); process.exit(1) }
const P = (id, given, date, x = {}) => ({ id, given, surname: "Exemplo", sex: "F", birth: { date, place: "" }, death: null, father: null, mother: null, spouses: [], notes: "", ...x });
await db.query("insert into tree(id,data,rev) values (1,$1,1)", [{ people: { mae: P("mae", "Ana", "1960"), rita: P("rita", "Rita", "14 JAN 1991", { mother: "mae" }), sol: P("sol", "Sol", "1980") }, marriages: {} }]);
await db.exec("insert into guest_links(token,label,can_suggest,trusted) values ('sim','Grupo',true,true),('nao','Outro',true,false); update tree_settings set auto_accept=true, auto_all=true");
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FALHOU", t) } };
const ask = async (tok, kind, pid, pay) => { await db.exec("set role anon"); try { return (await db.query("select guest_request($1,'Rita',$2,$3,$4,'') r", [tok, kind, pid, pay])).rows[0].r } catch (e) { return { err: e.message } } finally { await db.exec("reset role") } };
const tree = async () => (await db.query("select data->'people' p from tree")).rows[0].p, req = async id => (await db.query("select * from change_requests where id=$1", [id])).rows[0];
const f1 = "data:image/png;base64,AAAA", f2 = "data:image/png;base64,BBBB";
let r = await ask("sim", "edit", "rita", { "birth.date": "14/01/1992", given: "Rita Maria" }), q = await req(r.id);
ok(r.status === "aceite" && (await tree()).rita.given === "Rita Maria" && q.auto && q.before["birth.date"] === "14 JAN 1991", "correção entra e guarda o valor antigo");
ok((await ask("sim", "edit", "rita", { photo: f1 })).status === "aceite", "fotografia nova");
r = await ask("sim", "edit", "rita", { photo: f2 }); ok(r.status === "aceite" && (await req(r.id)).before.photo === f1 && (await db.query("select data from photos where person_id='rita'")).rows[0].data === f2, "troca de fotografia guarda a antiga");
r = await ask("sim", "add", "rita", { rel: "child", given: "Leo", surname: "Novo", "birth.date": "04/11/2020" }); let t = await tree(), k = Object.values(t).find(x => x.given === "Leo");
ok(r.status === "aceite" && k && k.mother === "rita", "pessoa nova");
const rev = (await db.query("select rev from tree")).rows[0].rev;
for (const [kind, pid, pay, nome] of [["edit", "rita", { "birth.date": "1950" }, "nascer antes da mãe"], ["add", "rita", { rel: "child", given: "Zé", surname: "X", "birth.date": "1985" }, "filho impossível"], ["add", "sol", { rel: "spouse", given: "ana", surname: "exemplo" }, "nome repetido"], ["add", "rita", { rel: "mother", given: "Outra", surname: "Mãe" }, "já tem mãe"], ["text", "rita", { text: "um recado" }, "recado"]]) {
  r = await ask("sim", kind, pid, pay); ok(r.status === "pendente" && (await req(r.id)).status === "pendente", nome + " fica à espera " + JSON.stringify(r)) }
ok((await db.query("select rev from tree")).rows[0].rev === rev && !Object.values(await tree()).some(x => ["Zé", "Outra"].includes(x.given)), "o que fica à espera não toca na árvore");
r = await ask("nao", "edit", "sol", { given: "Sola" }); ok(r.status === "pendente", "link sem confiança espera");
await db.exec("update tree_settings set auto_all=false"); ok((await ask("sim", "edit", "sol", { given: "Solange" })).status === "pendente" && (await ask("sim", "edit", "sol", { "birth.place": "Leiria" })).status === "aceite", "regra antiga intacta");
await db.exec("update tree_settings set auto_all=true, auto_accept=false"); ok((await ask("sim", "edit", "sol", { given: "Solita" })).status === "pendente", "desligada não aceita nada");
await db.exec("set role anon"); let e = null; try { await db.query("select arv_add('edit','sol','{\"given\":\"X\"}','','X',null,null,'',true)") } catch (x) { e = x } await db.exec("reset role"); ok(e, "função interna fechada");
const mail = async (e, k = "Leiria " + e) => { await db.exec("set role anon"); try { return (await db.query("select guest_request('nao','Rita','edit','sol',$1,'',$2) r", [{ "birth.place": k }, e])).rows[0].r } catch (x) { return { err: x.message } } finally { await db.exec("reset role") } };
r = await mail(" Rita@Exemplo.PT "); q = await req(r.id); ok(q.contact_email === "rita@exemplo.pt" && q.by_email === null, "email guardado à parte das contas");
ok((await req((await mail(null)).id)).contact_email === null, "sem email também segue"); ok((await mail("rita")).err && (await mail('a@b.pt"><x')).err, "email mal escrito");
await db.exec("insert into members(email,role) values ('rita@exemplo.pt','viewer'); select set_config('request.jwt.claims','{\"email\":\"rita@exemplo.pt\"}',false); set role authenticated"); ok((await db.query("select * from change_requests")).rows.length === 0, "escrever um email não abre pedidos a essa conta"); await db.exec("reset role");
console.log(bad ? bad + " falhas em " + n : n + " verificações certas"); process.exit(bad ? 1 : 0);
