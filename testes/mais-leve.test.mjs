// node testes/mais-leve.test.mjs <pasta com @electric-sql/pglite>  — os mesmos pedidos com e sem supabase/mais-leve.sql têm de dar o mesmo. Nomes inventados
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const rd = f => readFileSync(new URL(f, import.meta.url), "utf8"); let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FALHOU", t) } };
const FT = "data:image/png;base64,AAAA", S = [
  ["add", "filho", { rel: "father", given: "Rui", surname: "Novo", dead: "sim", notes: "nota", photo: FT }], ["add", "filho", { rel: "mother", given: "Eva", surname: "Nova" }], ["add", "filho", { rel: "father", given: "Outro" }],
  ["add", "ana", { rel: "child", given: "Ivo", surname: "Exemplo", sex: "M", "birth.date": "1990" }], ["add", "rui", { rel: "child", given: "Lia", surname: "Exemplo", sex: "F" }], ["add", "rui", { rel: "spouse", given: "Zita", surname: "Exemplo", sex: "F" }],
  ["add", "ana", { rel: "child", given: "Velho", "birth.date": "1950" }], ["add", "ana", { rel: "child", given: "Pessoa 7", surname: "Exemplo" }], ["add", "ana", { rel: "child", given: "Futuro", "birth.date": "2090" }], ["add", "ana", { rel: "child", given: "Torto", "birth.date": "ontem" }],
  ["edit", "ana", { "birth.date": "1962", "birth.place": "Vila" }], ["edit", "ana", { "birth.date": "1989" }], ["edit", "ana", { "death.date": "1970" }], ["edit", "filho", { given: "Tomé", notes: "mais", photo: FT }], ["edit", "filho", { photo: FT + "BBBB" }], ["edit", "p9", { "birth.date": "1700", "death.date": "1900" }], ["text", "ana", { text: "recado" }]];
async function corre(leve) {
  const db = new PGlite(); await db.exec(rd("base_antes.sql")); for (const f of ["pedidos", "acessos", "aceitar-tudo", "email-pedidos", "registo", "repor", "avisos", "poupar"].concat(leve ? "mais-leve" : [])) await db.exec(rd("../supabase/" + f + ".sql"));
  const P = (id, given, x = {}) => ({ id, given, surname: "Exemplo", sex: "F", birth: null, death: null, father: null, mother: null, spouses: [], notes: "", ...x });
  const people = { ana: P("ana", "Ana", { spouses: ["rui"] }), rui: P("rui", "Rui", { sex: "M", spouses: ["ana"] }), filho: P("filho", "Tomás", { sex: "M", birth: { date: "1995", place: "" } }) };
  for (let i = 0; i < 7300; i++) people["p" + i] = P("p" + i, "Pessoa " + i, { notes: "Assento inventado. ".repeat(33) });
  await db.query("insert into tree(id,data,rev) values (1,$1,1)", [{ people, marriages: { "ana|rui": { date: "1988", place: "" } }, me: "ana" }]);
  await db.exec("insert into guest_links(token,label,can_suggest,trusted) values ('sim','Grupo',true,true); update tree_settings set auto_accept=true, auto_all=true");
  const res = [], ms = [];
  for (const [k, p, pay] of S) { const s = performance.now(); let r; try { r = (await db.query("select guest_request('sim','Rita',$1,$2,$3,'','rita@exemplo.pt') r", [k, p, pay])).rows[0].r.status } catch (e) { r = e.message } ms.push(performance.now() - s); res.push(r) }
  const q = async s => (await db.query(s)).rows; let t = JSON.stringify([res, (await q("select data from tree"))[0].data, await q("select kind,person_id,person_name,fields,name,via,decided_by,request_id,undo from change_log order by request_id::text is null, kind, person_name, fields::text, undo::text"),
    await q("select action,email,name,detail from activity order by id"), await q("select person_id,data from photos order by data,person_id like 'p%'"), await q("select payload,before,status,auto,accepted,decided_by from change_requests order by created_at")]);
  // os números dos pedidos são ao acaso: trocam-se pela ordem
  const ids = await q("select id from change_requests order by created_at"); ids.forEach(({ id }, i) => { t = t.split(id).join("R" + i).split("p" + id.replaceAll("-", "")).join("pR" + i) });
  const norm = v => Array.isArray(v) ? v.map(norm) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, norm(v[k])])) : v; const o = norm(JSON.parse(t)); o[2] = o[2].map(x => JSON.stringify(x)).sort(); return { res, o, ms };
}
const [v, l] = [await corre(false), await corre(true)], md = a => Math.round(a.slice(0, 6).reduce((x, y) => x + y) / 6);
console.log(l.res.join(" | ")); console.log("média por pessoa nova: antes", md(v.ms), "ms, agora", md(l.ms), "ms");
["respostas", "árvore", "registo", "atividade", "fotografias", "pedidos"].forEach((x, i) => ok(JSON.stringify(v.o[i]) === JSON.stringify(l.o[i]), x + " iguais"));
ok(l.res.filter(x => x === "aceite").length >= 8 && l.res.includes("pendente") && l.o[2].length > 12, "a série tem de tudo"); ok(md(l.ms) < md(v.ms), "mais rápido");
console.log(bad ? bad + " falhas em " + n : n + " verificações certas"); process.exit(bad ? 1 : 0);
