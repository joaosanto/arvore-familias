// node testes/lote.test.mjs <pasta com @electric-sql/pglite> [repor.sql antigo]  — gravar um lote grande de pessoas; com o 2.º ficheiro compara o registo dos dois. Nomes inventados
import { readFileSync } from "node:fs"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const rd = f => readFileSync(new URL(f, import.meta.url), "utf8");
let n = 0, bad = 0; const ok = (c, t) => { n++; if (!c) { bad++; console.log("FALHOU", t) } };
async function corre(repor) {
  const db = new PGlite(); for (const f of ["base_antes", "../supabase/pedidos", "../supabase/acessos", "../supabase/aceitar-tudo", "../supabase/email-pedidos", "../supabase/registo"]) await db.exec(rd(f + ".sql")); await db.exec(repor);
  const P = (i, x = {}) => ({ id: "p" + i, given: "Pessoa " + i, surname: "Exemplo", sex: "F", birth: { date: "1900", place: "" }, death: null, father: i > 100 ? "p" + (i % 100) : null, mother: i > 100 ? "p" + (i % 97) : null, spouses: i % 3 ? ["p" + (i % 50)] : [], notes: "Assento inventado. ".repeat(35), ...x });
  const people = {}, marriages = {}; for (let i = 0; i < 6600; i++) people["p" + i] = P(i);
  for (let i = 0; i < 900; i++) marriages[`p${i}|p${i + 1}`] = { date: "1920", place: "" };
  await db.query("insert into tree(id,data,rev) values (1,$1,1)", [{ people, marriages }]);
  for (let i = 0; i < 135; i++) people["n" + i] = P(i, { id: "n" + i, given: "Nova " + i, father: i ? "n" + (i - 1) : "p5", mother: "p" + (i + 200), spouses: ["p" + i, "falta"] });
  for (let i = 300; i < 324; i++) people["p" + i] = { ...people["p" + i], father: "n" + (i - 300), spouses: i % 2 ? "estragado" : ["n1", "p7"], given: "Mudou " + i };
  delete people.p400; people.p401 = { ...people.p401, spouses: ["p400"], mother: null }; marriages["n1|p7"] = { date: "1930", place: "Vila" }; marriages["p1|p2"] = { date: "1921", place: "" }; delete marriages["p3|p4"];
  const s = performance.now(); await db.query("update tree set data=$1, rev=2, updated_by='x@x.pt'", [{ people, marriages }]);
  return { ms: Math.round(performance.now() - s), log: (await db.query("select kind,person_id,person_name,fields,email,undo from change_log order by kind,person_id,person_name,undo::text")).rows };
}
const novo = await corre(rd("../supabase/repor.sql") + rd("../supabase/mais-leve.sql")), g = id => novo.log.find(x => x.person_id === id && x.undo.t === "p");
console.log("lote de 161 pessoas:", novo.ms, "ms;", novo.log.length, "linhas no registo");
ok(novo.log.length === 164, "161 pessoas e 3 casamentos: " + novo.log.length); ok(novo.ms < 5000, "lento " + novo.ms);
ok(g("n2").fields.father[1] === "Nova 1 Exemplo" && g("n2").fields.mother[1] === "Pessoa 202 Exemplo" && g("n2").fields.spouses[1].startsWith("Pessoa 2 Exemplo"), "nomes nas pessoas novas " + JSON.stringify(g("n2").fields));
ok(g("p300").fields.father.join() === "Pessoa 0 Exemplo,Nova 0 Exemplo" && g("p400").kind === "saiu" && g("p401").fields.spouses[1] === "Pessoa 400 Exemplo", "nome de antes, de depois e de quem saiu");
ok(novo.log.some(x => x.undo.t === "m" && x.person_name === "Nova 1 Exemplo e Pessoa 7 Exemplo"), "nomes do casamento");
if (process.argv[3]) { const v = await corre(readFileSync(process.argv[3], "utf8")); console.log("versão antiga:", v.ms, "ms"); ok(JSON.stringify(v.log) === JSON.stringify(novo.log), "registo igual ao da versão antiga") }
console.log(bad ? bad + " falhas em " + n : n + " verificações certas"); process.exit(bad ? 1 : 0);
