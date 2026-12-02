// catraca-ingest · recebe passagens das catracas Face ID (Control iD) e grava em app_docs/catraca_ev.
// Aceita: (1) modo Monitor do Control iD: {object_changes:[{object:"access_logs",type:"inserted",values:{id,time,event,device_id,user_id,...}}],device_id}
//         (2) formato simples para um agente local: {eventos:[{data:"AAAA-MM-DD",hora:"HH:MM",usuario_id,nome,dispositivo}]}
// Segurança: token em ?token=… ou como segmento do caminho (/catraca-ingest/<token>/...), conferido com config/catraca.token.
import { createClient } from "jsr:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
const norm = (s: string) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const segs = url.pathname.split("/").filter(Boolean);
  const i = segs.indexOf("catraca-ingest");
  const token = url.searchParams.get("token") || (i >= 0 ? segs[i + 1] : "") || "";
  const { data: cfg } = await sb.from("app_docs").select("dados").eq("colecao", "config").eq("doc_id", "catraca").maybeSingle();
  const c = (cfg?.dados || {}) as { token?: string; dispositivos?: { id: string; nome: string }[] };
  if (!c.token || token !== c.token) return json({ ok: false, erro: "token inválido" }, 401);
  if (req.method === "GET") return json({ ok: true, servico: "catraca-ingest" });
  let body: any = {};
  try { body = await req.json(); } catch { return json({ ok: true, ignorado: "corpo vazio" }); }

  const evs: { data: string; hora: string; usuario_id: string; nome: string; dispositivo: string; evento: string }[] = [];
  const devNome = (id: string) => (c.dispositivos || []).find((d) => String(d.id) === String(id))?.nome || String(id || "catraca");
  for (const ch of body.object_changes || []) {
    if (ch.object !== "access_logs" || ch.type !== "inserted") continue;
    const v = ch.values || {};
    if (String(v.event) !== "7") continue; // 7 = acesso concedido no Control iD
    const t = new Date(Number(v.time) * 1000);
    const br = new Date(t.getTime() - 3 * 3600 * 1000); // horário de Brasília
    evs.push({ data: br.toISOString().slice(0, 10), hora: br.toISOString().slice(11, 16), usuario_id: String(v.user_id || ""), nome: "", dispositivo: devNome(v.device_id || body.device_id), evento: "concedido" });
  }
  for (const e of body.eventos || []) evs.push({ data: e.data, hora: e.hora, usuario_id: String(e.usuario_id || ""), nome: e.nome || "", dispositivo: e.dispositivo || "catraca", evento: e.evento || "concedido" });
  if (!evs.length) return json({ ok: true, gravados: 0 });

  const { data: fs } = await sb.from("app_docs").select("doc_id,dados").eq("colecao", "funcionarios");
  const { data: emps } = await sb.from("app_docs").select("doc_id,dados").eq("colecao", "empresas");
  const empNome = (id: string) => (emps || []).find((x: any) => x.doc_id === id)?.dados?.nome || "";
  const rows = evs.filter((e) => e.data && e.hora).map((e) => {
    const f: any = (fs || []).find((x: any) => (e.usuario_id && String(x.dados?.catraca_id || "") === e.usuario_id) || (e.nome && norm(x.dados?.nome) === norm(e.nome)));
    const nome = e.nome || f?.dados?.nome || ("ID " + e.usuario_id);
    const id = (norm(e.dispositivo) + "_" + (e.usuario_id || norm(nome)) + "_" + e.data + "T" + e.hora).replace(/[^a-z0-9_:\-T]/gi, "-").slice(0, 120);
    return { colecao: "catraca_ev", doc_id: id, dados: { data: e.data, hora: e.hora, usuario_id: e.usuario_id, nome, funcionario_id: f?.doc_id || "", empresa: f ? empNome(f.dados?.empresa_id) : "", dispositivo: e.dispositivo, evento: e.evento, origem: "api", recebido_em: new Date().toISOString() } };
  });
  const { error } = await sb.from("app_docs").upsert(rows, { onConflict: "colecao,doc_id", ignoreDuplicates: true });
  if (error) return json({ ok: false, erro: error.message }, 500);
  return json({ ok: true, gravados: rows.length });
});
