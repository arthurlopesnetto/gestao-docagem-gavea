// aceite-armador · página pública de aceite da work list pelo representante do armador (sem login no app).
// GET  ?p=<projeto>&t=<token>  → dados do navio e itens "Concluído" aguardando aceite
// POST {p,t,ids[],recusas[{id,motivo}],nome,cargo,obs,assin:"data:image/png;base64,…"} → grava aceite em lote (ou recusa)
// Segurança: token por projeto em config/aceite_link {token, ativo}. Gerado e desligado pela coordenação no app.
import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const LEGADO = "sapura-diamante";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,OPTIONS", "Access-Control-Allow-Headers": "content-type,apikey,authorization,x-client-info" };
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const col = (p: string, c: string) => (p === LEGADO ? c : p + "::" + c);
const fotos = (L: any) => (Array.isArray(L) ? L : []).map((f: any) => f && f.url).filter((u: any) => typeof u === "string" && u.startsWith("https://"));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const url = new URL(req.url);
  let body: any = {};
  if (req.method === "POST") { try { body = JSON.parse(await req.text()); } catch { return json({ ok: false, erro: "corpo inválido" }, 400); } }
  const p = String(body.p || url.searchParams.get("p") || LEGADO).toLowerCase().replace(/[^a-z0-9-]/g, "");
  const t = String(body.t || url.searchParams.get("t") || "");
  const { data: cfg } = await sb.from("app_docs").select("dados").eq("colecao", col(p, "config")).eq("doc_id", "aceite_link").maybeSingle();
  const c: any = cfg?.dados || {};
  if (!c.token || c.ativo === false || t !== c.token) return json({ ok: false, erro: "Link inválido ou desativado. Peça um novo link à Gávea." }, 401);

  if (req.method === "GET") {
    const { data: pj } = await sb.from("app_docs").select("dados").eq("colecao", col(p, "config")).eq("doc_id", "projeto").maybeSingle();
    const P: any = pj?.dados || {};
    const { data: rows } = await sb.from("app_docs").select("doc_id,dados").eq("colecao", col(p, "worklist"));
    const itens = (rows || []).filter((r: any) => r.dados?.status === "Concluído").map((r: any) => {
      const d = r.dados;
      return { id: r.doc_id, item: d.item, descricao: d.descricao, qtd: d.qtd, un: d.un, zona: d.zona, frente: d.frente, concluido_em: d.concluido_em, antes: fotos(d.fotos_antes), depois: fotos(d.fotos_depois) };
    }).sort((a: any, b: any) => String(a.item).localeCompare(String(b.item), "pt", { numeric: true }));
    const aceitos = (rows || []).filter((r: any) => r.dados?.status === "Aceito").length;
    return json({ ok: true, navio: P.navio || "", cliente: P.cliente || "", local: P.estaleiro || "", imo: P.imo || "", itens, aceitos });
  }

  const ids: string[] = Array.isArray(body.ids) ? body.ids.map(String) : [];
  const rec: { id: string; motivo: string }[] = Array.isArray(body.recusas) ? body.recusas : [];
  const nome = String(body.nome || "").trim(), cargo = String(body.cargo || "").trim(), obs = String(body.obs || "").trim();
  if (!ids.length && !rec.length) return json({ ok: false, erro: "Nenhum item marcado." }, 400);
  if (!nome || !cargo) return json({ ok: false, erro: "Informe nome e cargo." }, 400);
  let assin: any = null;
  if (ids.length) {
    const m = /^data:image\/png;base64,(.+)$/.exec(String(body.assin || ""));
    if (!m) return json({ ok: false, erro: "Falta a assinatura." }, 400);
    const bin = Uint8Array.from(atob(m[1]), (ch) => ch.charCodeAt(0));
    if (bin.length > 600000) return json({ ok: false, erro: "Assinatura grande demais." }, 400);
    const path = "aceites/" + p + "/" + crypto.randomUUID() + ".png";
    const up = await sb.storage.from("app-arquivos").upload(path, bin, { contentType: "image/png", upsert: false });
    if (up.error) return json({ ok: false, erro: "Não foi possível guardar a assinatura." }, 500);
    assin = { id: path, url: sb.storage.from("app-arquivos").getPublicUrl(path).data.publicUrl };
  }
  const em = new Date().toISOString(), lote = "ac-link-" + Date.now().toString(36);
  const todos = [...ids, ...rec.map((r) => String(r.id))];
  const { data: rows } = await sb.from("app_docs").select("doc_id,dados").eq("colecao", col(p, "worklist")).in("doc_id", todos);
  let aceitos = 0, recusados = 0;
  for (const r of rows || []) {
    const d: any = r.dados || {};
    if (d.status !== "Concluído") continue;
    let patch: any = null;
    if (ids.includes(r.doc_id)) { patch = { status: "Aceito", aceite: { nome, cargo, assin, em, lote, obs, por: "", via: "link do armador" } }; aceitos++; }
    else { const x = rec.find((y) => String(y.id) === r.doc_id); if (x) { patch = { status: "Recusado", recusa: { motivo: String(x.motivo || "").trim() || "Sem motivo informado", em, por: nome + " (" + cargo + ")", via: "link do armador" } }; recusados++; } }
    if (patch) await sb.rpc("app_doc_merge", { p_colecao: col(p, "worklist"), p_doc_id: r.doc_id, p_patch: patch });
  }
  return json({ ok: true, aceitos, recusados });
});
