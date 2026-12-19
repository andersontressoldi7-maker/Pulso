// PULSO MCP — Supabase Edge Function (Deno). MCP sobre HTTP (JSON-RPC 2.0).
// Autenticação: "Authorization: Bearer pulso_..." (token pessoal; só o hash SHA-256 fica no banco).
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, mcp-session-id, mcp-protocol-version", "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS" };

const PUBLIC = "https://pulso.andersontressoldi7.workers.dev";
const rm = (req: Request) => `Bearer resource_metadata="${req.headers.get("x-public-origin") || PUBLIC}/.well-known/oauth-protected-resource"`;
const hex = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const norm = (s: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const hoje = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
const agoraHM = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date());
const num = (v: unknown) => { if (typeof v === "number") return Number.isFinite(v) ? v : NaN; const s = String(v ?? "").trim(); const n = parseFloat(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s); return Number.isFinite(n) ? n : NaN; };
const data = (d?: string) => { if (!d) return hoje(); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error("Data inválida; use AAAA-MM-DD."); return d; };
const brl = (n: number) => "R$ " + n.toFixed(2).replace(".", ",");

async function categoria(uid: string, nome: string | undefined, kind: "despesa" | "receita"): Promise<string | null> {
  if (!nome) return null;
  const partes = nome.split(/→|->|>|\//).map((x) => x.trim()).filter(Boolean);
  const { data: cats } = await sb.from("pulso_categories").select("id,name,parent_id,kind").eq("user_id", uid);
  const all = cats || [];
  let parent: string | null = null, cur: string | null = null;
  for (const p of partes) {
    const ex = all.find((c) => norm(c.name) === norm(p) && (c.parent_id ?? null) === parent && c.kind === kind)
      || (partes.length === 1 ? all.find((c) => norm(c.name) === norm(p) && c.kind === kind) : undefined);
    if (ex) { cur = ex.id; } else {
      const { data: n, error } = await sb.from("pulso_categories").insert({ user_id: uid, name: p.slice(0, 40), parent_id: parent, kind }).select().single();
      if (error) throw new Error(error.message); all.push(n); cur = n.id;
    }
    parent = cur;
  }
  return cur;
}

async function lancar(uid: string, a: any, origem: string, conflito = false) {
  const tipo = String(a.tipo || "despesa").toLowerCase();
  if (tipo !== "despesa" && tipo !== "receita") throw new Error("tipo deve ser 'despesa' ou 'receita'.");
  const valor = num(a.valor); if (!(valor > 0)) throw new Error("valor deve ser maior que zero.");
  const d = data(a.data);
  const cid = await categoria(uid, a.categoria, tipo as any);
  let status = "ok";
  if (conflito) {
    const { data: dup } = await sb.from("pulso_tx").select("id").eq("user_id", uid).eq("date", d).eq("type", tipo).eq("amount", valor).neq("status", "exclusao_pendente").limit(1);
    if (dup && dup.length) status = "revisar";
  }
  const { data: row, error } = await sb.from("pulso_tx").insert({ user_id: uid, date: d, amount: valor, type: tipo, category_id: cid, note: String(a.descricao || "").slice(0, 200), origin: origem, status }).select().single();
  if (error) throw new Error(error.message);
  return { id: row.id, status, texto: `${tipo === "receita" ? "Receita" : "Despesa"} ${brl(valor)} em ${d}${a.categoria ? " (" + a.categoria + ")" : ""}${status === "revisar" ? " — possível duplicidade, ficou na fila de revisão" : ""} [id ${row.id}]` };
}

const TOOLS = [
  { name: "registrar_lancamento_rapido", description: "Registra uma receita ou despesa no PULSO. Categoria por nome (use 'Pai → Sub' para subcategoria); se não existir, é criada.",
    inputSchema: { type: "object", properties: { valor: { type: "number" }, tipo: { type: "string", enum: ["despesa", "receita"] }, categoria: { type: "string" }, descricao: { type: "string" }, data: { type: "string", description: "AAAA-MM-DD (padrão: hoje)" }, origem: { type: "string" } }, required: ["valor", "tipo"] } },
  { name: "registrar_lote_lancamentos", description: "Registra vários lançamentos de uma vez. Itens que parecem duplicados (mesma data, tipo e valor) entram na fila de revisão.",
    inputSchema: { type: "object", properties: { itens: { type: "array", items: { type: "object", properties: { valor: { type: "number" }, tipo: { type: "string", enum: ["despesa", "receita"] }, categoria: { type: "string" }, descricao: { type: "string" }, data: { type: "string" } }, required: ["valor", "tipo"] } }, modo_revisao: { type: "string", enum: ["pendente_se_conflito"] }, origem: { type: "string" } }, required: ["itens"] } },
  { name: "registrar_ajuste_saldo", description: "Informa o saldo real apurado; o PULSO cria um lançamento de ajuste com a diferença.",
    inputSchema: { type: "object", properties: { saldo_apurado: { type: "number" }, motivo: { type: "string" }, data: { type: "string" } }, required: ["saldo_apurado"] } },
  { name: "registrar_refeicao", description: "Registra uma refeição. Se o turno não for informado, é inferido pela hora atual (Brasília).",
    inputSchema: { type: "object", properties: { turno: { type: "string" }, calorias: { type: "number" }, proteinas: { type: "number" }, descricao: { type: "string" }, data: { type: "string" } }, required: ["calorias", "descricao"] } },
  { name: "registrar_agua", description: "Registra água em ml.", inputSchema: { type: "object", properties: { ml: { type: "number" }, data: { type: "string" } }, required: ["ml"] } },
  { name: "marcar_presenca_academia", description: "Marca presença (ou dia anulado) na academia.",
    inputSchema: { type: "object", properties: { data: { type: "string" }, status: { type: "string", enum: ["presente", "anulado"] }, obs: { type: "string" } }, required: ["status"] } },
  { name: "solicitar_exclusao_pendente", description: "Solicita exclusão de um lançamento (use o id devolvido ao registrar). Nada é apagado: fica pendente (e fora dos relatórios) até o usuário confirmar no app.",
    inputSchema: { type: "object", properties: { entidade: { type: "string", enum: ["lancamento"] }, id: { type: "string" }, motivo: { type: "string" } }, required: ["entidade", "id"] } },
  { name: "listar_registros", description: "Lista registros de um dia com seus IDs (para editar ou pedir exclusão). Padrão: hoje, até 20 itens.",
    inputSchema: { type: "object", properties: { entidade: { type: "string", enum: ["lancamento", "refeicao", "agua"] }, data: { type: "string" }, limite: { type: "number" } }, required: ["entidade"] } },
  { name: "editar_lancamento", description: "Edita uma receita/despesa existente (use listar_registros para achar o id). Só os campos enviados mudam; não cria registro novo.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, valor: { type: "number" }, tipo: { type: "string", enum: ["despesa", "receita"] }, categoria: { type: "string" }, descricao: { type: "string" }, data: { type: "string" } }, required: ["id"] } },
  { name: "editar_refeicao", description: "Edita uma refeição existente (use listar_registros para achar o id). Só os campos enviados mudam; não cria registro novo.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, turno: { type: "string" }, calorias: { type: "number" }, proteinas: { type: "number" }, descricao: { type: "string" }, data: { type: "string" } }, required: ["id"] } },
];

async function chamar(uid: string, nome: string, a: any): Promise<string> {
  switch (nome) {
    case "registrar_lancamento_rapido": return (await lancar(uid, a, a.origem || "mcp")).texto;
    case "registrar_lote_lancamentos": {
      if (!Array.isArray(a.itens) || !a.itens.length) throw new Error("itens vazio.");
      if (a.itens.length > 100) throw new Error("máximo de 100 itens por lote.");
      const out: string[] = []; let rev = 0;
      for (const it of a.itens) { const r = await lancar(uid, it, a.origem || "mcp", true); if (r.status === "revisar") rev++; out.push(r.texto); }
      return `${out.length} lançamentos registrados${rev ? `, ${rev} na fila de revisão` : ""}.\n- ` + out.join("\n- ");
    }
    case "registrar_ajuste_saldo": {
      const alvo = num(a.saldo_apurado); if (!Number.isFinite(alvo)) throw new Error("saldo_apurado inválido.");
      const { data: tx } = await sb.from("pulso_tx").select("type,amount,status").eq("user_id", uid).neq("status", "exclusao_pendente");
      let saldo = 0; for (const t of tx || []) { const v = Number(t.amount); if (t.type === "receita" || t.type === "resgatar") saldo += v; else if (t.type === "despesa" || t.type === "guardar") saldo -= v; else if (t.type === "ajuste") saldo += v; }
      const dif = Math.round((alvo - saldo) * 100) / 100;
      if (dif === 0) return `Saldo já confere: ${brl(alvo)}. Nenhum ajuste criado.`;
      const { error } = await sb.from("pulso_tx").insert({ user_id: uid, date: data(a.data), amount: dif, type: "ajuste", note: String(a.motivo || "Ajuste de saldo").slice(0, 200), origin: "mcp" });
      if (error) throw new Error(error.message);
      return `Ajuste de ${dif > 0 ? "+" : "−"}${brl(Math.abs(dif))} criado (saldo do app era ${brl(saldo)}, agora ${brl(alvo)}).`;
    }
    case "registrar_refeicao": {
      const kcal = num(a.calorias); if (!(kcal >= 0)) throw new Error("calorias inválidas.");
      let turno = String(a.turno || "").trim();
      if (!turno) {
        const { data: sh } = await sb.from("pulso_shifts").select("name,from_time").eq("user_id", uid).order("from_time");
        const hm = agoraHM(); const ok = (sh || []).filter((s) => s.from_time <= hm); turno = ok.length ? ok[ok.length - 1].name : ((sh || []).slice(-1)[0]?.name || "Refeição");
      }
      const { data: ins, error } = await sb.from("pulso_meals").insert({ user_id: uid, date: data(a.data), shift: turno.slice(0, 30), kcal, protein: num(a.proteinas) || 0, descr: String(a.descricao || "").slice(0, 200), origin: "mcp" }).select("id").single();
      if (error) throw new Error(error.message);
      return `Refeição registrada (${turno}): ${a.descricao} — ${kcal} kcal. [id ${ins.id}]`;
    }
    case "registrar_agua": {
      const ml = Math.round(num(a.ml)); if (!(ml > 0) || ml > 10000) throw new Error("ml deve estar entre 1 e 10000.");
      const { data: ins, error } = await sb.from("pulso_water").insert({ user_id: uid, date: data(a.data), ml }).select("id").single();
      if (error) throw new Error(error.message);
      return `${ml} ml de água registrados. [id ${ins.id}]`;
    }
    case "marcar_presenca_academia": {
      if (!["presente", "anulado"].includes(a.status)) throw new Error("status deve ser 'presente' ou 'anulado'.");
      const d = data(a.data);
      const { error } = await sb.from("pulso_gym").upsert({ user_id: uid, date: d, status: a.status, obs: String(a.obs || "").slice(0, 200) }, { onConflict: "user_id,date" });
      if (error) throw new Error(error.message);
      return `Academia ${d}: ${a.status}.`;
    }
    case "listar_registros": {
      const d = data(a.data), lim = Math.min(Math.max(Math.round(num(a.limite)) || 20, 1), 50);
      const tab = a.entidade === "lancamento" ? "pulso_tx" : a.entidade === "refeicao" ? "pulso_meals" : a.entidade === "agua" ? "pulso_water" : "";
      if (!tab) throw new Error("entidade deve ser lancamento, refeicao ou agua.");
      const { data: rows, error } = await sb.from(tab).select("*").eq("user_id", uid).eq("date", d).order("created_at", { ascending: false }).limit(lim);
      if (error) throw new Error(error.message);
      if (!rows || !rows.length) return `Nenhum registro de ${a.entidade} em ${d}.`;
      return rows.map((r: any) => a.entidade === "lancamento" ? `${r.id} | ${r.type} ${brl(Number(r.amount))} | ${r.note || "-"} | ${r.status}` : a.entidade === "refeicao" ? `${r.id} | ${r.shift} | ${r.descr || "-"} | ${r.kcal} kcal | ${r.protein} g prot` : `${r.id} | ${r.ml} ml`).join("\n");
    }
    case "editar_lancamento": {
      const { data: cur } = await sb.from("pulso_tx").select("*").eq("user_id", uid).eq("id", a.id).maybeSingle();
      if (!cur) throw new Error("Lançamento não encontrado.");
      if (cur.type !== "receita" && cur.type !== "despesa") throw new Error("Só receitas e despesas podem ser editadas por aqui.");
      const patch: Record<string, unknown> = {};
      const tipo = a.tipo ? String(a.tipo).toLowerCase() : cur.type;
      if (tipo !== "receita" && tipo !== "despesa") throw new Error("tipo deve ser 'despesa' ou 'receita'.");
      if (a.tipo) patch.type = tipo;
      if (a.valor !== undefined) { const v = num(a.valor); if (!(v > 0)) throw new Error("valor deve ser maior que zero."); patch.amount = v; }
      if (a.data) patch.date = data(a.data);
      if (a.descricao !== undefined) patch.note = String(a.descricao).slice(0, 200);
      if (a.categoria) patch.category_id = await categoria(uid, a.categoria, tipo as any);
      if (!Object.keys(patch).length) throw new Error("Nenhum campo para alterar.");
      const { error } = await sb.from("pulso_tx").update(patch).eq("user_id", uid).eq("id", a.id);
      if (error) throw new Error(error.message);
      return "Lançamento atualizado (nenhum registro novo foi criado).";
    }
    case "editar_refeicao": {
      const patch: Record<string, unknown> = {};
      if (a.turno) patch.shift = String(a.turno).slice(0, 30);
      if (a.calorias !== undefined) { const k = num(a.calorias); if (!(k >= 0)) throw new Error("calorias inválidas."); patch.kcal = k; }
      if (a.proteinas !== undefined) { const p = num(a.proteinas); if (!(p >= 0)) throw new Error("proteinas inválidas."); patch.protein = p; }
      if (a.descricao !== undefined) patch.descr = String(a.descricao).slice(0, 200);
      if (a.data) patch.date = data(a.data);
      if (!Object.keys(patch).length) throw new Error("Nenhum campo para alterar.");
      const { data: r, error } = await sb.from("pulso_meals").update(patch).eq("user_id", uid).eq("id", a.id).select("id").maybeSingle();
      if (error) throw new Error(error.message);
      if (!r) throw new Error("Refeição não encontrada.");
      return "Refeição atualizada (nenhum registro novo foi criado).";
    }
    case "solicitar_exclusao_pendente": {
      if (a.entidade !== "lancamento") throw new Error("Por ora só 'lancamento' aceita exclusão pendente.");
      const { data: r, error } = await sb.from("pulso_tx").update({ status: "exclusao_pendente", reason: String(a.motivo || "").slice(0, 200) }).eq("user_id", uid).eq("id", a.id).select("id").maybeSingle();
      if (error) throw new Error(error.message);
      if (!r) throw new Error("Lançamento não encontrado.");
      return "Exclusão solicitada. O lançamento já saiu dos relatórios e aguarda confirmação no app (Outros > Pendências).";
    }
  }
  throw new Error("Ferramenta desconhecida: " + nome);
}

const J = (o: unknown, s = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json", ...extra } });


const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const redirOk = (u: string) => { try { const x = new URL(u); return x.protocol === "https:" || (x.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(x.hostname)); } catch { return false; } };

async function oauth(req: Request, path: string): Promise<Response | null> {
  if (path === "/oauth/register" && req.method === "POST") {
    let b: any; try { b = await req.json(); } catch { return J({ error: "invalid_client_metadata" }, 400); }
    const uris: string[] = Array.isArray(b.redirect_uris) ? b.redirect_uris.map(String) : [];
    if (!uris.length || uris.length > 10 || !uris.every(redirOk)) return J({ error: "invalid_redirect_uri" }, 400);
    const client_id = "c_" + crypto.randomUUID().replace(/-/g, ""), client_name = String(b.client_name || "IA").slice(0, 60);
    const { error } = await sb.from("pulso_oauth_clients").insert({ client_id, client_name, redirect_uris: uris });
    if (error) return J({ error: "server_error" }, 500);
    return J({ client_id, client_name, redirect_uris: uris, token_endpoint_auth_method: "none", grant_types: ["authorization_code"], response_types: ["code"] }, 201);
  }
  if (path === "/oauth/token" && req.method === "POST") {
    const ct = req.headers.get("content-type") || ""; let p: Record<string, string> = {};
    try { p = ct.includes("json") ? await req.json() : Object.fromEntries(new URLSearchParams(await req.text())); } catch { return J({ error: "invalid_request" }, 400); }
    if (p.grant_type !== "authorization_code" || !p.code || !p.code_verifier) return J({ error: "unsupported_grant_type" }, 400);
    const ch = await hex(p.code);
    const { data: c } = await sb.from("pulso_oauth_codes").select("*").eq("code_hash", ch).maybeSingle();
    if (!c || c.used || new Date(c.expires_at) < new Date()) return J({ error: "invalid_grant" }, 400);
    if ((p.client_id && p.client_id !== c.client_id) || (p.redirect_uri && p.redirect_uri !== c.redirect_uri)) return J({ error: "invalid_grant" }, 400);
    const verif = b64u(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(p.code_verifier))));
    if (verif !== c.code_challenge) return J({ error: "invalid_grant" }, 400);
    const { data: claimed } = await sb.from("pulso_oauth_codes").update({ used: true }).eq("code_hash", ch).eq("used", false).select("code_hash");
    if (!claimed || !claimed.length) return J({ error: "invalid_grant" }, 400);
    const { data: cl } = await sb.from("pulso_oauth_clients").select("client_name").eq("client_id", c.client_id).maybeSingle();
    const raw = new Uint8Array(32); crypto.getRandomValues(raw);
    const token = "pulso_" + [...raw].map((x) => x.toString(16).padStart(2, "0")).join("");
    const { error } = await sb.from("pulso_tokens").insert({ user_id: c.user_id, token_hash: await hex(token), label: ("OAuth: " + (cl?.client_name || "IA")).slice(0, 40) });
    if (error) return J({ error: "server_error" }, 500);
    return J({ access_token: token, token_type: "Bearer" }, 200, { "Cache-Control": "no-store" });
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const path = new URL(req.url).pathname.replace(/^.*\/pulso-mcp/, "") || "/";
  const o = await oauth(req, path); if (o) return o;
  if (req.method !== "POST") return J({ error: "Use POST (MCP sobre HTTP)." }, 405);
  const m = (req.headers.get("authorization") || "").match(/^Bearer\s+(pulso_[a-f0-9]{64})$/);
  if (!m) return J({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Token ausente ou inválido." } }, 401, { "WWW-Authenticate": rm(req) });
  const { data: tk } = await sb.from("pulso_tokens").select("id,user_id").eq("token_hash", await hex(m[1])).maybeSingle();
  if (!tk) return J({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Token inválido ou revogado." } }, 401, { "WWW-Authenticate": rm(req) });
  let body: any; try { body = await req.json(); } catch { return J({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido" } }, 400); }
  const uid = tk.user_id as string;
  const one = async (r: any) => {
    const id = r.id ?? null;
    if (r.method === "initialize") return { jsonrpc: "2.0", id, result: { protocolVersion: r.params?.protocolVersion || "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "pulso-mcp", version: "1.0.0" } } };
    if (r.method === "ping") return { jsonrpc: "2.0", id, result: {} };
    if (r.method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
    if (r.method === "tools/call") {
      sb.from("pulso_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tk.id).then(() => {});
      try { return { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: await chamar(uid, r.params?.name, r.params?.arguments || {}) }] } }; }
      catch (e) { return { jsonrpc: "2.0", id, result: { isError: true, content: [{ type: "text", text: "Erro: " + (e as Error).message }] } }; }
    }
    if (id === null || r.method?.startsWith("notifications/")) return null;
    return { jsonrpc: "2.0", id, error: { code: -32601, message: "Método não suportado: " + r.method } };
  };
  if (Array.isArray(body)) { const rs = (await Promise.all(body.map(one))).filter(Boolean); return rs.length ? J(rs) : new Response(null, { status: 202, headers: CORS }); }
  const r = await one(body);
  return r ? J(r) : new Response(null, { status: 202, headers: CORS });
});
