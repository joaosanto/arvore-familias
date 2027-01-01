// Publica a árvore de uma família a partir do código que está no GitHub: o site no ar é sempre o código comum mais o familia.json.
//   node publicar.mjs            confere, monta e publica na Vercel
//   node publicar.mjs --ensaio   faz tudo menos publicar
// Recusa se houver alterações por guardar ou por enviar para o GitHub: assim o trabalho faz-se uma só vez, aqui.
// A pasta «extras/» (fora do git) leva o que é só desta família, como a música; vai para o site tal como está.
import { execFileSync as corre } from "node:child_process"; import { createHash } from "node:crypto"; import { cpSync, existsSync, readFileSync, writeFileSync, readdirSync, rmSync, statSync } from "node:fs"; import { join } from "node:path"; import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL(".", import.meta.url)), ensaio = process.argv.includes("--ensaio"), P = join(R, "publicar"), fim = t => { console.error("PAROU: " + t); process.exit(1) };
const git = (...a) => corre("git", a, { cwd: R, encoding: "utf8" }).trim(), no = (...a) => corre(process.execPath, a, { cwd: R, stdio: "inherit" });
if (git("status", "--porcelain")) fim("há alterações por guardar. Faça o commit primeiro.");
git("fetch", "-q"); const eu = git("rev-parse", "HEAD");
if (eu !== git("rev-parse", "@{u}")) ensaio ? console.log("Aviso: este código ainda não é o do GitHub. A sério, parava aqui.") : fim("este código não é o que está no GitHub. Falta git push ou git pull.");
no("testes/publico.test.mjs"); rmSync(P, { recursive: true, force: true }); no("montar.mjs");
const marca = "github.com/joaosanto/arvore-familias -->", pag = join(P, "index.html"), h = readFileSync(pag, "utf8"); if (!h.includes(marca)) fim("não encontrei a marca do projeto na página.");
writeFileSync(pag, h.replace(marca, () => `github.com/joaosanto/arvore-familias · versão ${eu.slice(0, 7)} -->`));
if (existsSync(join(R, "extras"))) cpSync(join(R, "extras"), P, { recursive: true });
const site = JSON.parse(readFileSync(join(R, "familia.json"), "utf8")).site;
console.log(`Versão ${eu.slice(0, 7)} montada em publicar/.`); if (ensaio) process.exit(0);
if (!existsSync(join(R, ".vercel/project.json"))) fim("falta ligar esta pasta ao projeto da Vercel: npx vercel link.");
cpSync(join(R, ".vercel"), join(P, ".vercel"), { recursive: true });
corre("npx", ["vercel", "deploy", "--prod", "--yes"], { cwd: P, stdio: "inherit" });
if (!site) process.exit(0);
const soma = b => createHash("sha256").update(b).digest("hex"); let mal = 0;
for (const f of readdirSync(P)) { if (f.startsWith(".") || f === "vercel.json" || !statSync(join(P, f)).isFile()) continue;
  const r = await fetch(`${site}/${f === "index.html" ? "" : f}`, { cache: "no-store" }), ok = r.ok && soma(Buffer.from(await r.arrayBuffer())) === soma(readFileSync(join(P, f))); if (!ok) { mal++; console.error("DIFERENTE no ar: " + f) } }
if (mal) fim("o que está no ar não é igual ao que foi montado."); console.log(`No ar e confirmado, ficheiro a ficheiro: ${site}`);
