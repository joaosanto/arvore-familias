// Texto do email, sem envio, para se poder testar em separado.
const CAMPO = { given: "Nome próprio", surname: "Apelidos", sex: "Sexo", "birth.date": "Data de nascimento", "birth.place": "Local de nascimento", "death.date": "Data de falecimento", "death.place": "Local de falecimento", dead: "Falecimento", notes: "Notas", photo: "Fotografia", father: "Pai", mother: "Mãe", spouses: "Cônjuges", loss: "Perda", "casamento.date": "Data do casamento", "casamento.place": "Local do casamento", "casamento.status": "Situação do casal" };
const ORDEM = Object.keys(CAMPO), MES = { JAN: "jan", FEB: "fev", MAR: "mar", APR: "abr", MAY: "mai", JUN: "jun", JUL: "jul", AUG: "ago", SEP: "set", OCT: "out", NOV: "nov", DEC: "dez" };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const corta = s => s.length > 200 ? s.slice(0, 200) + "…" : s;
function valor(k, v) {
  v = String(v ?? ""); if (!v) return "";
  if (k === "photo") return { tinha: "a que tinha", nova: "fotografia nova", outra: "outra fotografia" }[v] || "";
  if (k === "dead") return "já faleceu"; if (k === "sex") return { M: "masculino", F: "feminino" }[v] || "";
  if (k.endsWith("date")) { const i = v.match(/^(\d{4})-(\d\d)-(\d\d)$/); if (i) return `${+i[3]}/${i[2]}/${i[1]}`; return v.replace(/\b[A-Z]{3}\b/g, m => MES[m] || m).replace("ABT ", "cerca de ") }
  return corta(v);
}
export function mensagem(n, site = "") {
  const M = n.mudou || [], Q = n.pedidos || [], A = n.acessos || [], quem = [...new Set([...M, ...Q].map(x => x.quem).filter(Boolean))];
  const nomes = quem.length > 2 ? `${quem.slice(0, 2).join(", ")} e mais ${quem.length - 2}` : quem.join(" e ");
  const total = Math.max(n.total || 0, M.length), partes = [];
  if (total) partes.push(total === 1 ? "1 alteração" : total + " alterações"); if (Q.length) partes.push(Q.length === 1 ? "1 pedido à espera" : Q.length + " pedidos à espera"); if (A.length) partes.push(A.length === 1 ? "1 pessoa pede para entrar" : A.length + " pessoas pedem para entrar");
  const assunto = ("Árvore da família: " + partes.join(", ") + (nomes ? " (" + nomes + ")" : "")).replace(/[\r\n]+/g, " ").slice(0, 180);
  const T = [], H = [], titulo = t => { T.push("", t.toUpperCase()); H.push(`<h2 style="font:600 17px Georgia,serif;margin:28px 0 4px">${esc(t)}</h2>`) };
  const cx = (a, b, c) => H.push(`<div style="padding:12px 0;border-bottom:1px solid #ddd5c4"><b>${esc(a)}</b>${b}<div style="color:#766c5a;font-size:13px;margin-top:6px">${esc(c)}</div></div>`);
  if (M.length) { titulo("O que mudou"); for (const x of M) {
    const tipo = { novo: "pessoa nova", saiu: "retirada da árvore", muitas: "alteração em bloco" }[x.kind], f = x.fields || {};
    const L = Object.keys(f).sort((a, b) => ORDEM.indexOf(a) - ORDEM.indexOf(b)).map(k => [CAMPO[k] || k, valor(k, f[k][0]), valor(k, f[k][1])]);
    T.push("", x.pessoa + (tipo ? ` (${tipo})` : ""), ...L.map(([c, a, d]) => `  ${c}: ${a ? a + " -> " : ""}${d || "retirado"}`), `  por ${x.quem || "desconhecido"}`);
    cx(x.pessoa, (tipo ? ` · ${esc(tipo)}` : "") + L.map(([c, a, d]) => `<div style="margin-top:5px"><span style="color:#766c5a">${esc(c)}:</span> ${a ? `<s style="color:#8d8371">${esc(a)}</s> → ` : ""}${esc(d || "retirado")}</div>`).join(""), "por " + (x.quem || "desconhecido")) }
    if (total > M.length) { T.push("", `E mais ${total - M.length}.`); H.push(`<p>E mais ${total - M.length}.</p>`) } }
  if (Q.length) { titulo("À espera da tua decisão"); for (const x of Q) { const t = x.kind === "text" ? "deixou um recado" : x.kind === "add" ? "quer acrescentar um familiar" : "quer corrigir a ficha"; T.push("", `${x.pessoa}: ${x.quem} ${t}`, ...(x.texto ? ["  «" + corta(x.texto) + "»"] : [])); cx(x.pessoa, x.texto ? `<div style="margin-top:5px">«${esc(corta(x.texto))}»</div>` : "", `${x.quem} ${t}`) } }
  if (A.length) { titulo("Pedem para entrar"); for (const x of A) { T.push("", x.quem + (x.nota ? ` («${corta(x.nota)}»)` : "")); cx(x.quem, "", x.nota ? "«" + corta(x.nota) + "»" : "") } }
  const url = site + "/?ver=registo", fim = "Para ver tudo ou repor uma alteração";
  return { assunto, texto: ["Novidades na árvore da família.", ...T, "", `${fim}: ${url}`, "Podes desligar estes avisos em «Dados»."].join("\n"),
    html: `<div style="font:16px/1.5 -apple-system,Segoe UI,sans-serif;color:#25211a;max-width:560px;margin:auto;padding:8px"><p>Novidades na árvore da família.</p>${H.join("")}<p style="margin-top:24px"><a href="${url}" style="color:#8a5a12">${fim}</a></p><p style="color:#766c5a;font-size:13px">Podes desligar estes avisos em «Dados».</p></div>` };
}
