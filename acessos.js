/* Gávea · Acessos ao app
Painel para administradores darem, reenviarem ou tirarem o acesso das pessoas.
Usa a função convidar-usuario do Supabase (envia o e-mail de convite).
Depende de window.__gx = { sb, perfil } criado pela camada Supabase do app. */
(function () {
"use strict";
var FN = "convidar-usuario";
var PAPEIS = [
["equipe", "Equipe"],
["coordenador", "Coordenador (vê financeiro)"],
["admin", "Administrador (gerencia acessos)"],
["cliente", "Cliente"]
];
var ROTULO = { "sem conta": "Sem acesso", convidado: "Convite enviado", ativo: "Ativo", desativado: "Desativado" };
var COR = { "sem conta": "mute", convidado: "warn", ativo: "ok", desativado: "bad" };

var css = [
"#gx-ac{position:fixed;inset:0;z-index:90;background:rgba(10,20,30,.55);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto;font-family:var(--f-body,system-ui,sans-serif)}",
"#gx-ac .pn{background:var(--surface,#fff);color:var(--fg,#14212e);border:1px solid var(--line,#d5dce3);border-radius:14px;width:100%;max-width:1180px;box-shadow:0 10px 40px rgba(0,0,0,.25)}",
"#gx-ac .hd{background:var(--navy,#12324f);color:#fff;padding:16px 20px;border-radius:14px 14px 0 0;display:flex;align-items:center;gap:12px}",
"#gx-ac .hd b{font-family:var(--f-display,'Arial Narrow',sans-serif);font-size:24px;font-weight:600;flex:1}",
"#gx-ac .hd button{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.4);border-radius:8px;padding:6px 12px;cursor:pointer;font:inherit}",
"#gx-ac .bd{padding:16px 20px;display:flex;flex-direction:column;gap:12px}",
"#gx-ac .nt{background:var(--info-soft,#dde9f7);color:var(--fg);border-radius:10px;padding:10px 12px;font-size:13px;line-height:1.45}",
"#gx-ac .ms{border-radius:10px;padding:10px 12px;font-size:13px}",
"#gx-ac .ms.ok{background:var(--ok-soft,#dcf2e5)}#gx-ac .ms.bad{background:var(--bad-soft,#f9dfdc)}#gx-ac .ms.warn{background:var(--warn-soft,#fbf0d3)}",
"#gx-ac .fl{display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
"#gx-ac .fl input{flex:1;min-width:180px}",
"#gx-ac table{width:100%;border-collapse:collapse;font-size:13px}",
"#gx-ac th{text-align:left;font-weight:600;color:var(--muted,#5b6b7a);font-size:11px;text-transform:uppercase;letter-spacing:.06em;padding:6px 6px;border-bottom:1px solid var(--line)}",
"#gx-ac td{padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:middle}",
"#gx-ac td small{display:block;color:var(--muted);font-size:11.5px}",
"#gx-ac input,#gx-ac select{font:inherit;font-size:13px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--fg);width:100%;box-sizing:border-box}",
"#gx-ac .bt{font:inherit;font-size:12.5px;padding:6px 10px;border-radius:8px;border:1px solid var(--line);background:var(--surface2,#f5f7f9);color:var(--fg);cursor:pointer;white-space:nowrap}",
"#gx-ac .bt.pri{background:var(--accent,#e5661c);border-color:var(--accent);color:#fff}",
"#gx-ac .bt.dg{color:var(--bad,#c0362c)}",
"#gx-ac .bt[disabled]{opacity:.5;cursor:wait}",
"#gx-ac .tg{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11.5px;font-weight:600;white-space:nowrap}",
"#gx-ac .tg.ok{background:var(--ok-soft);color:var(--ok)}#gx-ac .tg.warn{background:var(--warn-soft);color:var(--warn)}#gx-ac .tg.bad{background:var(--bad-soft);color:var(--bad)}#gx-ac .tg.mute{background:var(--surface2,#f5f7f9);color:var(--muted)}",
"#gx-ac .acs{display:flex;gap:6px;flex-wrap:wrap}",
"#gx-ac td:nth-child(2){min-width:230px}#gx-ac td:nth-child(3){min-width:190px}",
"@media (max-width:760px){#gx-ac thead{display:none}#gx-ac tr{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:10px 0;border-bottom:1px solid var(--line)}#gx-ac td{border:0;padding:2px 0}#gx-ac td:first-child,#gx-ac td.ac{grid-column:1/-1}}"
].join("\n");

function el(tag, attrs) {
var e = document.createElement(tag);
if (attrs) for (var k in attrs) {
if (k === "text") e.textContent = attrs[k];
else if (k === "class") e.className = attrs[k];
else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
else if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== false) e.setAttribute(k, attrs[k]);
}
for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c == null) continue; e.append(c.nodeType ? c : document.createTextNode(String(c))); }
return e;
}

function gx() { return window.__gx || {}; }
function ehAdmin() { var p = gx().perfil; return !!(p && p.papel === "admin"); }

async function chamar(corpo) {
var sb = gx().sb;
var r = await sb.functions.invoke(FN, { body: corpo });
if (r.error) {
var msg = r.error.message || "Erro";
try { var j = await r.error.context.json(); if (j && j.erro) msg = j.erro; } catch (e) {}
throw new Error(msg);
}
if (r.data && r.data.erro) throw new Error(r.data.erro);
return r.data;
}

async function lerPessoas() {
var sb = gx().sb;
var r = await sb.from("app_docs").select("doc_id,dados").eq("colecao", "pessoas");
if (r.error) throw new Error(r.error.message);
return (r.data || []).map(function (x) { var d = x.dados || {}; return { id: x.doc_id, nome: d.nome || x.doc_id, funcao: d.funcao || "", email: d.email || "", perfil: d.perfil || "" }; });
}

async function gravarEmailPessoa(id, email) {
var sb = gx().sb;
var r = await sb.from("app_docs").select("dados").eq("colecao", "pessoas").eq("doc_id", id).maybeSingle();
if (r.error || !r.data) return;
var d = Object.assign({}, r.data.dados || {}, { email: email });
await sb.from("app_docs").update({ dados: d }).eq("colecao", "pessoas").eq("doc_id", id);
}

function papelSugerido(p) {
if (/planej/i.test(p.perfil || "")) return "coordenador";
return "equipe";
}

var estado = { linhas: [], filtro: "" };

async function carregar(box, msgBox) {
box.replaceChildren(el("div", { class: "nt", text: "Carregando…" }));
try {
var res = await Promise.all([lerPessoas(), chamar({ acao: "status" })]);
var pessoas = res[0], st = res[1];
var porPessoa = {}, porEmail = {};
(st.pendentes || []).forEach(function (x) { if (x.pessoa_id) porPessoa[x.pessoa_id] = x; if (x.email) porEmail[x.email.toLowerCase()] = x; });
(st.lista || []).forEach(function (x) { if (x.pessoa_id) porPessoa[x.pessoa_id] = x; if (x.email) porEmail[x.email.toLowerCase()] = x; });
var usados = {};
var linhas = pessoas.map(function (p) {
var s = porPessoa[p.id] || (p.email && porEmail[p.email.toLowerCase()]) || null;
if (s) usados[(s.email || "").toLowerCase()] = 1;
var conta = s && s.situacao !== "sem conta";
return {
pessoa_id: p.id, nome: p.nome, funcao: p.funcao,
email: (conta && s.email) || p.email || (s && s.email) || "",
papel: (s && s.papel) || papelSugerido(p),
situacao: s ? s.situacao : "sem conta",
entrou_em: s && s.entrou_em
};
});
(st.lista || []).forEach(function (x) {
if (!usados[(x.email || "").toLowerCase()] && !linhas.some(function (l) { return l.pessoa_id && l.pessoa_id === x.pessoa_id; }))
linhas.push({ pessoa_id: x.pessoa_id, nome: x.nome || x.email, funcao: "(sem cadastro de pessoa)", email: x.email, papel: x.papel, situacao: x.situacao, entrou_em: x.entrou_em });
});
var ordem = { ativo: 0, convidado: 1, desativado: 2, "sem conta": 3 };
linhas.sort(function (a, b) { return (ordem[a.situacao] - ordem[b.situacao]) || a.nome.localeCompare(b.nome, "pt-BR"); });
estado.linhas = linhas;
desenhar(box, msgBox);
} catch (e) {
box.replaceChildren(el("div", { class: "ms bad", text: "Não consegui carregar os acessos: " + e.message }));
}
}

function aviso(msgBox, tipo, texto) {
msgBox.replaceChildren(el("div", { class: "ms " + tipo, text: texto }));
msgBox.scrollIntoView({ block: "nearest" });
}

function desenhar(box, msgBox) {
var meuId = (gx().perfil || {}).pessoa_id;
var f = (estado.filtro || "").toLowerCase();
var tb = el("tbody");
estado.linhas.filter(function (l) { return !f || (l.nome + " " + l.funcao + " " + l.email).toLowerCase().indexOf(f) >= 0; }).forEach(function (l) {
var iEmail = el("input", { type: "email", value: l.email, placeholder: "e-mail da pessoa" });
var sPapel = el("select");
PAPEIS.forEach(function (p) { var o = el("option", { value: p[0], text: p[1] }); if (p[0] === l.papel) o.selected = true; sPapel.append(o); });
var eu = meuId && l.pessoa_id === meuId;
if (eu) { sPapel.disabled = true; iEmail.disabled = true; }
var acs = el("div", { class: "acs" });
function botao(rot, cls, acao, confirmar) {
var b = el("button", { class: "bt " + (cls || ""), text: rot });
b.addEventListener("click", async function () {
var email = iEmail.value.trim().toLowerCase(), papel = sPapel.value;
if (acao !== "desativar" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { aviso(msgBox, "bad", "Informe um e-mail válido para " + l.nome + "."); iEmail.focus(); return; }
if (confirmar && !window.confirm(confirmar.replace("{e}", email).replace("{n}", l.nome))) return;
acs.querySelectorAll("button").forEach(function (x) { x.disabled = true; });
b.textContent = "Aguarde…";
try {
var r = await chamar({ acao: acao, pessoa_id: l.pessoa_id, nome: l.nome, email: email, papel: papel });
if (l.pessoa_id && email && email !== (l.email || "").toLowerCase()) { try { await gravarEmailPessoa(l.pessoa_id, email); } catch (e) {} }
aviso(msgBox, r.aviso ? "warn" : "ok", l.nome + ": " + (r.aviso || r.msg || "feito."));
await carregar(box, msgBox);
} catch (e) {
aviso(msgBox, "bad", l.nome + ": " + e.message);
acs.querySelectorAll("button").forEach(function (x) { x.disabled = false; });
b.textContent = rot;
}
});
return b;
}
if (eu) acs.append(el("small", { text: "Você" }));
else if (l.situacao === "sem conta") acs.append(botao("Dar acesso e enviar convite", "pri", "convidar", "Enviar convite de acesso para {n} no e-mail {e}?"));
else if (l.situacao === "convidado") { acs.append(botao("Salvar", "", "convidar")); acs.append(botao("Reenviar e-mail", "", "reenviar", "Reenviar o e-mail de acesso para {e}?")); acs.append(botao("Tirar acesso", "dg", "desativar", "Tirar o acesso de {n}?")); }
else if (l.situacao === "ativo") { acs.append(botao("Salvar", "", "convidar")); acs.append(botao("Tirar acesso", "dg", "desativar", "Tirar o acesso de {n}? A pessoa não vai mais conseguir entrar.")); }
else if (l.situacao === "desativado") acs.append(botao("Devolver acesso", "pri", "convidar", "Devolver o acesso de {n} e enviar e-mail para {e}?"));
var quando = l.entrou_em ? "último acesso " + new Date(l.entrou_em).toLocaleDateString("pt-BR") : "";
tb.append(el("tr", null,
el("td", null, el("b", { text: l.nome }), el("small", { text: l.funcao })),
el("td", null, iEmail),
el("td", null, sPapel),
el("td", null, el("span", { class: "tg " + (COR[l.situacao] || "mute"), text: ROTULO[l.situacao] || l.situacao }), quando ? el("small", { text: quando }) : null),
el("td", { class: "ac" }, acs)
));
});
box.replaceChildren(el("table", null,
el("thead", null, el("tr", null, el("th", { text: "Pessoa" }), el("th", { text: "E-mail" }), el("th", { text: "Perfil de acesso" }), el("th", { text: "Situação" }), el("th", { text: "" }))),
tb));
}

function abrir() {
if (!ehAdmin()) return;
var velho = document.getElementById("gx-ac"); if (velho) velho.remove();
var msgBox = el("div");
var box = el("div");
var busca = el("input", { type: "search", placeholder: "Buscar pessoa…" });
busca.addEventListener("input", function () { estado.filtro = busca.value; desenhar(box, msgBox); });
var ov = el("div", { id: "gx-ac", role: "dialog", "aria-modal": "true", "aria-label": "Acessos ao app" },
el("div", { class: "pn" },
el("div", { class: "hd" }, el("b", { text: "Acessos ao app" }), el("button", { type: "button", text: "Fechar", onclick: fechar })),
el("div", { class: "bd" },
el("div", { class: "nt" },
"Escolha o perfil e clique em ", el("b", { text: "Dar acesso e enviar convite" }),
". A pessoa recebe um e-mail com um link para criar a própria senha. ",
el("b", { text: "Equipe" }), " usa o app no dia a dia; ",
el("b", { text: "Coordenador" }), " também vê custos e financeiro; ",
el("b", { text: "Administrador" }), " pode, além disso, gerenciar estes acessos."),
el("div", { class: "fl" }, busca, el("button", { class: "bt", type: "button", text: "Atualizar", onclick: function () { carregar(box, msgBox); } })),
msgBox, box)));
ov.addEventListener("click", function (e) { if (e.target === ov) fechar(); });
document.addEventListener("keydown", esc);
document.body.append(ov);
carregar(box, msgBox);
}
function esc(e) { if (e.key === "Escape") fechar(); }
function fechar() { var o = document.getElementById("gx-ac"); if (o) o.remove(); document.removeEventListener("keydown", esc); }

function instalarBotao() {
if (!ehAdmin()) return;
if (document.querySelector(".gx-acessos")) return;
var imp = Array.prototype.find.call(document.querySelectorAll("button.gx-imp"), function (b) { return b.offsetParent !== null; });
if (!imp) return;
var b = el("button", { class: "gx-sair gx-imp gx-acessos", type: "button", text: "Acessos", title: "Dar ou tirar acesso ao app", onclick: abrir });
imp.parentNode.insertBefore(b, imp);
}

var st = document.createElement("style"); st.textContent = css; document.head.append(st);
new MutationObserver(function () { instalarBotao(); }).observe(document.documentElement, { childList: true, subtree: true });
setInterval(instalarBotao, 2000);
window.__gxAcessos = { abrir: abrir };
})();
