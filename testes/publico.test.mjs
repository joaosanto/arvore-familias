// node testes/publico.test.mjs   confirma que nada privado vai para o repositório: chaves, emails, telefones, dados de uma família
import { execFileSync } from "node:child_process"; import { readFileSync } from "node:fs"; import { fileURLToPath } from "node:url";
const R = fileURLToPath(new URL("..", import.meta.url)), git = (...a) => execFileSync("git", a, { cwd: R, encoding: "utf8", maxBuffer: 1 << 28 }); let bad = 0; const mal = t => { bad++; console.log("ATENÇÃO", t) };
const F = git("ls-files", "-co", "--exclude-standard").split("\n").filter(Boolean);
const P = [["chave secreta do Supabase", /sb_secret_[A-Za-z0-9_-]{8,}|sbp_[a-f0-9]{20,}/g], ["token JWT", /eyJ[\w-]{15,}\.eyJ[\w-]{15,}/g], ["chave privada", /-----BEGIN [A-Z ]*PRIVATE KEY/g], ["chave de serviço", /\b(sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|AIza[\w-]{30,})/g], ["base de dados verdadeira", /\b[a-z]{20}\.supabase\.co/g], ["telefone", /(?<![\d.])(?:\+351 ?)?9[1236]\d ?\d{3} ?\d{3}(?![\d.])/g], ["email", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g]];
const bom = /@(?:[\w-]+\.)*(?:exemplo|example|x|e|a|b|t)\.(?:pt|com|org)$|@exemplo\.invalid$|^(?:three|esbuild|supabase-js|nodemailer|leaflet|tracking)@|cosinekitty@gmail\.com/i, minif = /^(casas|ceu|rostos)\.js$/;
for (const f of F) {
  if (/(^|\/)(familia\.json|instalar\.sql|avisos-relogio\.sql|\.env.*)$/.test(f) && !/^(exemplos|supabase)\//.test(f) || /^testes\/dados\//.test(f)) mal("não devia estar aqui: " + f);
  if (/\.(png|jpe?g|webp|heic|ico)$/i.test(f)) { if (!/^(icone-180\.png|docs\/imagens\/)/.test(f)) mal("imagem inesperada: " + f); continue }
  const t = readFileSync(R + f, "utf8"); for (const [n, r] of P) { if (n === "telefone" && minif.test(f)) continue; for (const m of new Set(t.match(r) || [])) if (!(n === "email" && (bom.test(m) || f === "CONTRIBUTING.md" && t.includes(`- **Prefere escrever?** Mande um email para [${m}](mailto:${m}).`)))) mal(`${n} em ${f}: ${m.slice(0, 6)}…`) }
}
console.log(bad ? bad + " por ver" : F.length + " ficheiros sem dados privados"); process.exit(bad ? 1 : 0);
