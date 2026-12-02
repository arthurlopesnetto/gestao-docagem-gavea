// ia · especialista do app Gestão de Docagens (análise de documentos e fotos).
// Recebe {prompt, images:[{media_type,data}], docs:[{media_type:"application/pdf",data}]} de um usuário logado e devolve {json}.
// Precisa do segredo ANTHROPIC_API_KEY no Supabase (Edge Functions › Secrets). Modelo em IA_MODEL (padrão claude-sonnet-5-5).
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const out = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return out({ erro: "IA não configurada: falta o segredo ANTHROPIC_API_KEY no Supabase." }, 503);
  let b: any;
  try { b = await req.json(); } catch { return out({ erro: "corpo inválido" }, 400); }
  if (!b?.prompt || String(b.prompt).length > 40000) return out({ erro: "prompt ausente ou grande demais" }, 400);
  const content: any[] = [];
  for (const d of (b.docs || []).slice(0, 4)) content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: d.data } });
  for (const i of (b.images || []).slice(0, 8)) content.push({ type: "image", source: { type: "base64", media_type: /^image\/(jpeg|png|gif|webp)$/.test(i.media_type) ? i.media_type : "image/jpeg", data: i.data } });
  content.push({ type: "text", text: String(b.prompt) });
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("IA_MODEL") || "claude-sonnet-5-5", max_tokens: 2000, messages: [{ role: "user", content }] }),
  });
  const j = await r.json();
  if (!r.ok) return out({ erro: j?.error?.message || "falha na IA" }, 502);
  const txt = (j.content || []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
  const m = txt.match(/\{[\s\S]*\}/);
  let json: unknown = null;
  try { json = m ? JSON.parse(m[0]) : null; } catch { json = null; }
  if (!json) return out({ erro: "resposta da IA fora do formato", bruto: txt.slice(0, 500) }, 502);
  return out({ json });
});
