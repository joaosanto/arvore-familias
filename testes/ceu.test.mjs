// Contas do céu contra mapas já publicados de figuras históricas:  node testes/ceu.test.mjs
import fs from "fs"; import vm from "vm"; import assert from "assert"; globalThis.window = globalThis;
vm.runInThisContext(fs.readFileSync(new URL("../ceu.js", import.meta.url), "utf8"));
const perto = (a, b, t) => assert(Math.abs((a - b + 540) % 360 - 180) < .1, t + ": " + a.toFixed(3) + " e devia ser " + b), S = (s, g) => ceu.SIG.indexOf(s) * 30 + g;
assert.equal(Object.keys(ceu.DE).length, 64); assert.equal(ceu.CANAL.length, 36);
// Einstein, Ulm, 14-3-1879, 11h30 da hora solar local
let t = new Date("1879-03-14T10:50:00Z"), h = ceu.desenho(t);
perto(h.cons[0].lon, S("Peixes", 23.51), "Sol"); perto(h.cons[2].lon, S("Sagitário", 14.53), "Lua"); perto(ceu.ascendente(t, 48.4, 10), S("Caranguejo", 11.65), "ascendente"); assert.equal(h.perfil, "1/4");
// Ra Uru Hu, que criou o Human Design: 9-4-1948, 0h14 em Montreal
h = ceu.desenho(new Date("1948-04-09T05:14:00Z")); assert.deepEqual([h.tipo, h.perfil, h.autoridade, h.cruz.join()], ["Manifestor", "5/1", "Esplénica", "51,57,61,62"]);
// relógio: hora de verão, hora antiga de Lisboa, hora que não existiu e hora repetida
const i = (...a) => ceu.instante(...a).map(d => d.toISOString().slice(0, 19));
assert.deepEqual(i(1984, 5, 12, 10, 0, "Europe/Lisbon"), ["1984-05-12T09:00:00"]); assert.deepEqual(i(1899, 1, 1, 10, 0, "Europe/Lisbon"), ["1899-01-01T10:36:45"]);
assert.equal(i(2020, 3, 29, 1, 30, "Europe/Lisbon").length, 0); assert.equal(i(2020, 10, 25, 1, 30, "Europe/Lisbon").length, 2);
assert.equal(ceu.dia(1984, 3, 20).signo.length, 2); assert.deepEqual(ceu.dia(1984, 5, 12).signo, [1]);
console.log("contas do céu: tudo certo");
