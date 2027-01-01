// Antepassados comuns e laços entre famílias, numa família inventada:  node testes/comuns.test.mjs
import fs from "fs"; import vm from "vm"; import assert from "assert";
const h = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const i = h.indexOf("function acCaminhos("), j = h.indexOf("const acLacos="); assert(i > 0 && j > i);
const fam = L => { const o = {}; L.trim().split("\n").forEach(l => { const [id, sex, f, m] = l.trim().split(" "); o[id] = { id, sex, father: f === "-" ? null : f, mother: m === "-" ? null : m } }); return o };
function monta(pessoas, pares = []) {
  const c = { D: pessoas, pares }; vm.createContext(c);
  vm.runInContext(`const P=id=>id&&D[id];const parentsOf=id=>[D[id].father,D[id].mother].filter(P);const kidsOf=id=>Object.values(D).filter(c=>c.father===id||c.mother===id);
    const spousesOf=id=>[...new Set([...kidsOf(id).map(k=>k.father===id?k.mother:k.father).filter(P),...pares.filter(p=>p.includes(id)).map(p=>p[0]===id?p[1]:p[0])])];
    const mkey=(a,b)=>[a,b].sort().join("|");const ancMap=id=>{const m=new Map([[id,0]]),q=[id];while(q.length){const x=q.shift();parentsOf(x).forEach(p=>{if(!m.has(p)){m.set(p,m.get(x)+1);q.push(p)}})}return m};
    ${h.slice(i, j)};this.com=acComuns;this.cruza=acCruza;this.familias=acFamilias`, c); return c }
// avo×ava: filhos fa e fb; os filhos deles (pa, pb) casam e têm eu
const A = monta(fam(`avo M - -
ava F - -
fa M avo ava
fb F avo ava
xa F - -
xb M - -
pa M fa xa
pb F xb fb
eu F pa pb`));
let r = A.com("pa", "pb"); assert.equal(r.length, 1); assert.equal(r[0].c.join(), "avo,ava"); assert.equal(r[0].v[0].a.join(), "pa,fa"); assert.equal(r[0].v[0].b.join(), "pb,fb");
r = A.cruza("eu"); assert.equal(r.length, 1); assert.equal(r[0].f + r[0].m, "papb");
assert.equal(A.com("xa", "xb").length, 0, "sem antepassados comuns");
r = A.com("eu", "avo"); assert(r.every(o => o.c.join() === "avo")); assert.equal(r[0].v.length, 2, "dois caminhos até ao mesmo avô"); assert.equal(r[0].v[0].b.length, 0);
// meios-irmãos: uma só pessoa em comum
r = monta(fam("p M - -\nm1 F - -\nm2 F - -\na M p m1\nb F p m2")).com("a", "b"); assert.equal(r.length, 1); assert.equal(r[0].c.join(), "p");
// dois irmãos casaram com duas irmãs; e um primo dele com outra irmã dela
const B = monta(fam(`b1 M - -
b2 F - -
pf M b1 b2
tf M b1 b2
mf F - -
pm M - -
mm F - -
f M pf mf
fi M pf mf
fp M tf -
m F pm mm
mi F pm mm
mj F pm mm
eu M f m`), [["fi", "mi"], ["fp", "mj"]]);
r = B.familias("eu"); assert.equal(r.map(o => o.t + ":" + o.p + "×" + o.q).sort().join(), "fam:fp×mj,irm:fi×mi"); assert.equal(B.cruza("eu").length, 0);
console.log("antepassados comuns: tudo certo");
