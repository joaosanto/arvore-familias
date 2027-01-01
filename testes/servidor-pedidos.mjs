// Servidor de testes dos pedidos, só neste computador (porta 4181). A app fala com uma base Postgres temporária, em memória, com supabase/pedidos.sql aplicado.
//   node testes/servidor-pedidos.mjs <pasta com @electric-sql/pglite>
//   ARVORE_DADOS e ARVORE_PORTA como em servidor.py. /?como=novo&nome=Ana+Silva  conta por autorizar, com esse nome
//   /?como=dono|tia|ver  entra com conta (administrador, quem aprova, quem só vê) · /?convite=ped|conf|so  entra por link
import { readFileSync } from "node:fs"; import { createServer } from "node:http"; import { createRequire } from "node:module"; import { pathToFileURL } from "node:url";
const { PGlite } = await import(pathToFileURL(createRequire(process.argv[2] + "/x.js").resolve("@electric-sql/pglite")));
const rd = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
// ARVORE_NOVA=<familia.json>: começa como uma família nova, com a instalação completa e a árvore vazia
const NOVA = process.env.ARVORE_NOVA && JSON.parse(readFileSync(process.env.ARVORE_NOVA, "utf8")), { base, pagina, cabecalhos } = await import("../montar.mjs");
const db = new PGlite(); if (NOVA) { await db.exec(rd("testes/supabase-fingido.sql")); await db.exec(base(NOVA)) }
else { for (const f of ["testes/base_antes.sql", "supabase/pedidos.sql"]) await db.exec(rd(f));
for (const f of ["acessos", "aceitar-tudo", "email-pedidos", "registo", "repor", "avisos", "poupar", "mais-leve", "mais-tempo", "gravar-so-o-que-mudou", ...(process.env.ARVORE_SEM_ENQ ? [] : ["enquadramento", "quem-esta", "enviar-email"]), "alteracoes-da-ficha", "hora-do-nascimento", "corrigir-pelo-link", ...(process.env.ARVORE_SEM_MEM ? [] : ["memorias"]), ...(process.env.ARVORE_SEM_VID ? [] : ["videos"]), ...(process.env.ARVORE_SEM_MELH ? [] : ["fotos-melhoradas"])]) await db.exec(rd("supabase/" + f + ".sql"));
const D = JSON.parse(process.env.ARVORE_DADOS ? readFileSync(process.env.ARVORE_DADOS, "utf8") : rd("testes/dados/arvore.json"));
// fotografias que venham nos dados (testes/ficticia.py) vão para a tabela delas
const FOTOS = Object.values(D.people).filter(p => p.photo).map(p => [p.id, p.photo]); for (const p of Object.values(D.people)) delete p.photo;
for (const f of FOTOS) await db.query("insert into photos(person_id,data) values ($1,$2)", f);
await db.query("insert into tree(id,data,rev) values (1,$1,1)", [{ people: D.people, marriages: D.marriages }]); if (process.env.ARVORE_FOTOS !== "0" && !FOTOS.length) await db.exec(`insert into photos(person_id,data) select k, 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="hsl('||(n*37%360)||' 60% 50%)"/><!--'||repeat(md5(k),800)||'--></svg>' from (select k, row_number() over () n from jsonb_object_keys((select data->'people' from tree)) k limit 150) x`);
await db.exec(`insert into members(email,role,name) values ('dono@exemplo.pt','admin','Dono'),('tia@exemplo.pt','approver','Tia Exemplo'),('ver@exemplo.pt','viewer','Primo Exemplo');
 insert into guest_links(token,label,can_suggest,trusted) values ('ped','Primos',true,false),('conf','Tios',true,true),('so','Vizinhos',false,false); insert into tree_owner values ('dono@exemplo.pt'); insert into members(email,role,name) values ('outro@exemplo.pt','admin','Outro Administrador')`);
}
// ARVORE_MELH=<ficheiro.json>: {id:{data,x,y,z,r}} põe versões melhoradas (inventadas)
if (process.env.ARVORE_MELH) for (const [k, m] of Object.entries(JSON.parse(readFileSync(process.env.ARVORE_MELH, "utf8")))) await db.query("insert into photo_better(person_id,de,data,x,y,z,r) select person_id,left(md5(data),12),$2,$3,$4,$5,$6 from photos where person_id=$1", [k, m.data, m.x, m.y, m.z, m.r]);
// ARVORE_VID=<ficheiro.json>: [{yt,title,people,who,secs,cover}] põe vídeos (inventados)
if (process.env.ARVORE_VID) for (const v of JSON.parse(readFileSync(process.env.ARVORE_VID, "utf8"))) await db.query("insert into videos(yt,title,people,who,secs,cover) values ($1,$2,$3,$4,$5,$6)", [v.yt, v.title, v.people, v.who, v.secs || null, v.cover || null]);
const id = s => { if (!/^[a-z_]+$/.test(s)) throw Error("nome " + s); return '"' + s + '"' }, js = v => v !== null && typeof v === "object" ? JSON.stringify(v) : v;
if (process.env.ARVORE_AUTO) await db.exec("update tree_settings set auto_accept=true, auto_all=true"); // aceita logo o que vem de confiança, como na base verdadeira
let q = Promise.resolve();
async function run({ who, t, op, d, f = [], o, n, cols, rpc, args = {}, one, conflict }) {
  await db.exec(`select set_config('request.jwt.claims','${who ? JSON.stringify({ email: id(who).slice(1, -1) + "@exemplo.pt" }) : ""}',false); set role ${who ? "authenticated" : "anon"}`);
  try {
    if (rpc) { const k = Object.keys(args); return { data: (await db.query(`select ${id(rpc)}(${k.map((x, i) => id(x) + " => $" + (i + 1)).join(",")}) r`, k.map(x => args[x]))).rows[0].r, error: null } }
    const a = [], p = v => "$" + a.push(v), w = () => f.length ? " where " + f.map(([k, c, v]) => c === "in" ? `${id(c && k)}::text = any(${p(v)}::text[])` : `${id(k)} ${c === "neq" ? "<>" : "="} ${p(v)}`).join(" and ") : "";
    const C = cols && cols !== "*" ? cols.split(",").map(x => id(x.trim())).join(",") : "*"; let s, rows = [];
    if (op === "select") s = `select ${C} from ${id(t)}${w()}${o ? ` order by ${id(o[0])} ${o[1] ? "asc" : "desc"}` : ""}${n ? " limit " + +n : ""}`;
    else if (op === "delete") s = `delete from ${id(t)}${w()}`;
    else if (op === "update") { const set = Object.keys(d).map(k => `${id(k)} = ${p(js(d[k]))}`).join(","); s = `update ${id(t)} set ${set}${w()}${cols ? " returning " + C : ""}` }
    else for (const r of [].concat(d)) { a.length = 0; const k = Object.keys(r); s = `insert into ${id(t)}(${k.map(id)}) values (${k.map(x => p(js(r[x])))})${op === "upsert" ? ` on conflict (${id(conflict)}) do update set ${k.map(x => `${id(x)}=excluded.${id(x)}`)}` : ""}`; await db.query(s, a); s = null }
    if (s) rows = (await db.query(s, a)).rows; return { data: one ? rows[0] || null : rows, error: null };
  } catch (e) { return { data: null, error: { message: e.message } } } finally { await db.exec("reset role") }
}
const CLIENT = `(()=>{const who=new URLSearchParams(location.search).get('como'),go=b=>fetch('/sb',{method:'POST',body:JSON.stringify({who,...b})}).then(r=>r.json());
class Q{constructor(t){this.b={t,op:'select',f:[]}}select(c){this.b.cols=c;return this}eq(k,v){this.b.f.push([k,'eq',v]);return this}neq(k,v){this.b.f.push([k,'neq',v]);return this}in(k,v){this.b.f.push([k,'in',v]);return this}
order(k,o){this.b.o=[k,!(o&&o.ascending===false)];return this}limit(n){this.b.n=n;return this}maybeSingle(){this.b.one=1;return this}
insert(d){this.b.op='insert';this.b.d=d;return this}update(d){this.b.op='update';this.b.d=d;return this}delete(){this.b.op='delete';return this}upsert(d){this.b.op='upsert';this.b.d=d;this.b.conflict=this.b.t==='photos'?'person_id':'email';return this}
then(a,b){return go(this.b).then(a,b)}}
const s=who?{user:{email:who+'@exemplo.pt',user_metadata:{name:new URLSearchParams(location.search).get('nome')||''}}}:null;window.supabase={createClient:()=>({from:t=>new Q(t),rpc:(rpc,args)=>go({rpc,args}),channel:()=>({on(){return this},subscribe(){return this}}),removeChannel(){},functions:{invoke:async(n,o)=>{const x=await go({rpc:"mail_begin",args:{p_to:o.body.para,p_tipo:o.body.tipo}});window.__email=(window.__email||[]).concat(o.body);return x.error?{data:null,error:{context:{json:async()=>({erro:x.error.message})}}}:{data:{enviado:true},error:null}}},
auth:{getSession:async()=>({data:{session:s}}),onAuthStateChange(){},signUp:async o=>(window.__conta=o,{data:{user:{identities:[{}]}},error:null}),signOut:async()=>({})}})}})();`;
createServer((req, res) => {
  const p = req.url.split("?")[0], H = Object.fromEntries(JSON.parse(cabecalhos(NOVA || {})).headers[0].headers.map(h => [h.key, h.value]));
  if (p === "/sb" && req.method === "POST") { let b = ""; req.setEncoding("utf8"); req.on("data", x => b += x); req.on("end", () => { q = q.then(async () => { const r = await run(JSON.parse(b)); res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(r)) }).catch(e => { res.writeHead(500); res.end(e.message) }) }); return }
  if (["/rostos.js", "/ceu.js", "/casas.js"].includes(p)) { res.writeHead(200, { ...H, "Content-Type": "text/javascript; charset=utf-8" }); return res.end(rd(p.slice(1))) }
  if (p !== "/") { res.writeHead(404); return res.end() }
  const h = pagina(NOVA || { nome: "Árvore da Família", supabase: { url: "https://exemplo.invalid", key: "sb_publishable_teste" } }), i = h.indexOf('<script id="online-config">'), j = h.indexOf("</script>", i) + 9;
  res.writeHead(200, { ...H, "Content-Type": "text/html; charset=utf-8" }); res.end(h.slice(0, j) + "<script>" + CLIENT + "</script>" + h.slice(j));
}).listen(+process.env.ARVORE_PORTA || 4181, "127.0.0.1");
