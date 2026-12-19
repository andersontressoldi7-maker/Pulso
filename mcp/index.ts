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

const mes = (m?: string) => { if (!m) return hoje().slice(0, 7); if (!/^\d{4}-\d{2}$/.test(m)) throw new Error("Mês inválido; use AAAA-MM."); return m; };
const addMes = (m: string, n: number) => { const [y, mo] = m.split("-").map(Number); const t = y * 12 + (mo - 1) + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };
const dia = (v: unknown) => { const n = Math.round(num(v)); if (!(n >= 1 && n <= 31)) throw new Error("dia deve ser de 1 a 31."); return n; };
const DS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const hora = (h: string) => { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h || "")) throw new Error("hora deve ser HH:MM."); return h; };
const dias = (d: any) => { if (d == null) return [0, 1, 2, 3, 4, 5, 6]; if (!Array.isArray(d) || !d.length || d.some((x) => !Number.isInteger(x) || x < 0 || x > 6)) throw new Error("dias: lista de 0 (domingo) a 6 (sábado)."); return [...new Set(d as number[])].sort(); };
const janela = (b: any) => (b.start_month || b.end_month) ? ` · ${b.start_month || "…"} a ${b.end_month || "…"}` : "";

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
  { name: "cadastrar_conta_fixa", description: "Cadastra conta fixa mensal, salário/recebimento ou parcela. tipo 'conta' (padrão) ou 'salario'. Para parcelas informe parcelas_total e parcela_atual (número da parcela do mês atual; padrão 1) ou mes_inicio/mes_fim (AAAA-MM). Categoria por nome ('Pai → Sub'; criada se não existir). Devolve o id.",
    inputSchema: { type: "object", properties: { nome: { type: "string" }, valor: { type: "number" }, dia: { type: "number", description: "dia do mês do vencimento/recebimento" }, tipo: { type: "string", enum: ["conta", "salario"] }, categoria: { type: "string" }, parcelas_total: { type: "number" }, parcela_atual: { type: "number" }, mes_inicio: { type: "string" }, mes_fim: { type: "string" } }, required: ["nome", "valor", "dia"] } },
  { name: "listar_contas_fixas", description: "Lista contas fixas, salários e parcelas com ids, valor, dia e janela de meses.",
    inputSchema: { type: "object", properties: {} } },
  { name: "editar_conta_fixa", description: "Edita uma conta fixa (id de listar_contas_fixas). Só os campos enviados mudam. ativa=false pausa a conta.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, nome: { type: "string" }, valor: { type: "number" }, dia: { type: "number" }, categoria: { type: "string" }, ativa: { type: "boolean" }, mes_inicio: { type: "string" }, mes_fim: { type: "string" } }, required: ["id"] } },
  { name: "ajustar_conta_no_mes", description: "Muda o valor e/ou o dia de uma conta fixa só em um mês (ex.: ônibus com 50 a mais em dezembro). Não altera o valor padrão.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, mes: { type: "string", description: "AAAA-MM (padrão: mês atual)" }, valor: { type: "number" }, dia: { type: "number" } }, required: ["id"] } },
  { name: "marcar_conta_paga", description: "Marca uma conta fixa/salário como pago(a)/recebido(a) em um mês, gerando o lançamento. pago=false desfaz.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, mes: { type: "string" }, pago: { type: "boolean" }, data: { type: "string" } }, required: ["id"] } },
  { name: "cadastrar_ciclo_salario", description: "Cria um ciclo de salário (período do mês que cada salário precisa cobrir), ex.: dia 15 ao dia 29. conta_id opcional liga ao salário (id de listar_contas_fixas).",
    inputSchema: { type: "object", properties: { nome: { type: "string" }, dia_inicio: { type: "number" }, dia_fim: { type: "number" }, conta_id: { type: "string" } }, required: ["nome", "dia_inicio", "dia_fim"] } },
  { name: "listar_ciclos", description: "Lista os ciclos de salário.", inputSchema: { type: "object", properties: {} } },
  { name: "cadastrar_rotina", description: "Cadastra um item da rotina diária. hora HH:MM; dias 0=domingo..6=sábado (padrão todos); icone opcional (check, sun, moon, gym, brief, book, food, drop, flame, heart, car, bed, bolt, star).",
    inputSchema: { type: "object", properties: { titulo: { type: "string" }, hora: { type: "string" }, dias: { type: "array", items: { type: "number" } }, icone: { type: "string" }, nota: { type: "string" } }, required: ["titulo", "hora"] } },
  { name: "listar_rotina", description: "Lista os itens da rotina com ids, hora e dias.", inputSchema: { type: "object", properties: {} } },
  { name: "editar_rotina", description: "Edita um item da rotina (id de listar_rotina). Só os campos enviados mudam.",
    inputSchema: { type: "object", properties: { id: { type: "string" }, titulo: { type: "string" }, hora: { type: "string" }, dias: { type: "array", items: { type: "number" } }, icone: { type: "string" }, nota: { type: "string" } }, required: ["id"] } },
  { name: "resumo_financeiro_mes", description: "Resumo do mês: saldo REAL (só o que foi confirmado) e saldo ESTIMADO (real + contas e salários ainda não confirmados), com a lista de contas do mês e o status de cada uma (pago/pendente). Use marcar_conta_paga para confirmar.",
    inputSchema: { type: "object", properties: { mes: { type: "string", description: "AAAA-MM (padrão: mês atual)" } } } },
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
    case "cadastrar_conta_fixa": {
      const tipo = a.tipo === "salario" ? "salario" : "conta"; const valor = num(a.valor); if (!(valor > 0)) throw new Error("valor deve ser maior que zero.");
      if (!a.nome) throw new Error("nome obrigatório.");
      let sm: string | null = a.mes_inicio ? mes(a.mes_inicio) : null, em: string | null = a.mes_fim ? mes(a.mes_fim) : null;
      if (a.parcelas_total) { const tot = Math.round(num(a.parcelas_total)), atual = Math.round(num(a.parcela_atual || 1)); if (!(tot >= 1 && atual >= 1 && atual <= tot)) throw new Error("parcelas inválidas."); sm = addMes(hoje().slice(0, 7), -(atual - 1)); em = addMes(sm, tot - 1); }
      const cid = await categoria(uid, a.categoria, tipo === "salario" ? "receita" : "despesa");
      const { data: r, error } = await sb.from("pulso_bills").insert({ user_id: uid, name: String(a.nome).slice(0, 60), amount: valor, kind: tipo, day: dia(a.dia), category_id: cid, start_month: sm, end_month: em }).select().single();
      if (error) throw new Error(error.message);
      return `${tipo === "salario" ? "Salário" : "Conta"} "${r.name}" ${brl(valor)} dia ${r.day}${janela(r)} cadastrado(a) [id ${r.id}]`;
    }
    case "listar_contas_fixas": {
      const { data: r, error } = await sb.from("pulso_bills").select("*").eq("user_id", uid).order("day"); if (error) throw new Error(error.message);
      const { data: cats } = await sb.from("pulso_categories").select("id,name").eq("user_id", uid); const cn = new Map((cats || []).map((x: any) => [x.id, x.name]));
      return (r || []).map((b: any) => `${b.id} | ${b.kind === "salario" ? "salário" : "conta"} | ${b.name} | ${brl(Number(b.amount))} | dia ${b.day}${janela(b)} | ${cn.get(b.category_id) || "sem categoria"}${b.active ? "" : " | pausada"}`).join("\n") || "Nenhuma conta fixa.";
    }
    case "editar_conta_fixa": {
      const p: any = {};
      if (a.nome) p.name = String(a.nome).slice(0, 60); if (a.valor != null) { const v = num(a.valor); if (!(v > 0)) throw new Error("valor inválido."); p.amount = v; }
      if (a.dia != null) p.day = dia(a.dia); if (typeof a.ativa === "boolean") p.active = a.ativa;
      if (a.mes_inicio != null) p.start_month = a.mes_inicio ? mes(a.mes_inicio) : null; if (a.mes_fim != null) p.end_month = a.mes_fim ? mes(a.mes_fim) : null;
      if (a.categoria) { const { data: b0 } = await sb.from("pulso_bills").select("kind").eq("user_id", uid).eq("id", a.id).maybeSingle(); p.category_id = await categoria(uid, a.categoria, b0?.kind === "salario" ? "receita" : "despesa"); }
      if (!Object.keys(p).length) throw new Error("Nenhum campo para alterar.");
      const { data: r, error } = await sb.from("pulso_bills").update(p).eq("user_id", uid).eq("id", a.id).select("id").maybeSingle();
      if (error) throw new Error(error.message); if (!r) throw new Error("Conta não encontrada.");
      return "Conta atualizada (nenhuma nova foi criada).";
    }
    case "ajustar_conta_no_mes": {
      const m = mes(a.mes); const p: any = {}; if (a.valor != null) { const v = num(a.valor); if (!(v >= 0)) throw new Error("valor inválido."); p.amount = v; } if (a.dia != null) p.day = dia(a.dia);
      if (!Object.keys(p).length) throw new Error("Informe valor e/ou dia.");
      const { data: b } = await sb.from("pulso_bills").select("id").eq("user_id", uid).eq("id", a.id).maybeSingle(); if (!b) throw new Error("Conta não encontrada.");
      const { error } = await sb.from("pulso_bill_status").upsert({ user_id: uid, bill_id: a.id, month: m, ...p }, { onConflict: "bill_id,month" }); if (error) throw new Error(error.message);
      return `Ajustado só em ${m}${p.amount != null ? ": " + brl(p.amount) : ""}${p.day ? ", dia " + p.day : ""}.`;
    }
    case "marcar_conta_paga": {
      const m = mes(a.mes), pago = a.pago !== false;
      const { data: b } = await sb.from("pulso_bills").select("*").eq("user_id", uid).eq("id", a.id).maybeSingle(); if (!b) throw new Error("Conta não encontrada.");
      const { data: st } = await sb.from("pulso_bill_status").select("*").eq("user_id", uid).eq("bill_id", a.id).eq("month", m).maybeSingle();
      if (pago) {
        if (st?.status === "pago") return "Já estava marcada como paga neste mês.";
        const valor = st?.amount != null ? Number(st.amount) : Number(b.amount), d = a.data ? data(a.data) : (m === hoje().slice(0, 7) ? hoje() : `${m}-${String(Math.min(st?.day || b.day, 28)).padStart(2, "0")}`);
        const { error: e1 } = await sb.from("pulso_tx").insert({ user_id: uid, date: d, amount: valor, type: b.kind === "salario" ? "receita" : "despesa", category_id: b.category_id, note: b.name, origin: "bill", bill_id: b.id, status: "ok" }); if (e1) throw new Error(e1.message);
        const { error: e2 } = await sb.from("pulso_bill_status").upsert({ user_id: uid, bill_id: b.id, month: m, status: "pago", paid_on: d }, { onConflict: "bill_id,month" }); if (e2) throw new Error(e2.message);
        return `"${b.name}" marcada como ${b.kind === "salario" ? "recebida" : "paga"} em ${d} (${brl(valor)}).`;
      }
      const { data: ts } = await sb.from("pulso_tx").select("id,date").eq("user_id", uid).eq("bill_id", b.id).eq("origin", "bill");
      for (const t of (ts || []).filter((t: any) => String(t.date).slice(0, 7) === m)) await sb.from("pulso_tx").delete().eq("user_id", uid).eq("id", t.id);
      await sb.from("pulso_bill_status").upsert({ user_id: uid, bill_id: b.id, month: m, status: "pendente", paid_on: null }, { onConflict: "bill_id,month" });
      return `"${b.name}" voltou para pendente em ${m}.`;
    }
    case "cadastrar_ciclo_salario": {
      const { data: r, error } = await sb.from("pulso_cycles").insert({ user_id: uid, name: String(a.nome).slice(0, 40), start_day: dia(a.dia_inicio), end_day: dia(a.dia_fim), bill_id: a.conta_id || null }).select().single();
      if (error) throw new Error(error.message); return `Ciclo "${r.name}" do dia ${r.start_day} ao ${r.end_day} criado [id ${r.id}]`;
    }
    case "listar_ciclos": {
      const { data: r, error } = await sb.from("pulso_cycles").select("*").eq("user_id", uid).order("start_day"); if (error) throw new Error(error.message);
      return (r || []).map((c: any) => `${c.id} | ${c.name} | dia ${c.start_day} ao ${c.end_day}`).join("\n") || "Nenhum ciclo.";
    }
    case "cadastrar_rotina": {
      if (!a.titulo) throw new Error("titulo obrigatório.");
      const { data: r, error } = await sb.from("pulso_routine").insert({ user_id: uid, title: String(a.titulo).slice(0, 60), note: String(a.nota || "").slice(0, 120), icon: a.icone || "check", time: hora(a.hora), days: dias(a.dias) }).select().single();
      if (error) throw new Error(error.message); return `Rotina "${r.title}" às ${r.time} (${r.days.map((d: number) => DS[d]).join(", ")}) cadastrada [id ${r.id}]`;
    }
    case "listar_rotina": {
      const { data: r, error } = await sb.from("pulso_routine").select("*").eq("user_id", uid).order("time"); if (error) throw new Error(error.message);
      return (r || []).map((x: any) => `${x.id} | ${x.time} | ${x.title}${x.note ? " (" + x.note + ")" : ""} | ${x.days.map((d: number) => DS[d]).join(",")}`).join("\n") || "Rotina vazia.";
    }
    case "editar_rotina": {
      const p: any = {}; if (a.titulo) p.title = String(a.titulo).slice(0, 60); if (a.hora) p.time = hora(a.hora); if (a.dias) p.days = dias(a.dias); if (a.icone) p.icon = a.icone; if (a.nota != null) p.note = String(a.nota).slice(0, 120);
      if (!Object.keys(p).length) throw new Error("Nenhum campo para alterar.");
      const { data: r, error } = await sb.from("pulso_routine").update(p).eq("user_id", uid).eq("id", a.id).select("id").maybeSingle();
      if (error) throw new Error(error.message); if (!r) throw new Error("Item da rotina não encontrado."); return "Rotina atualizada.";
    }
    case "resumo_financeiro_mes": {
      const m = mes(a.mes);
      const [{ data: bs }, { data: sts }, { data: txs }] = await Promise.all([
        sb.from("pulso_bills").select("*").eq("user_id", uid).eq("active", true),
        sb.from("pulso_bill_status").select("*").eq("user_id", uid).eq("month", m),
        sb.from("pulso_tx").select("type,amount,date,status").eq("user_id", uid).gte("date", m + "-01").lte("date", m + "-31").neq("status", "exclusao_pendente")]);
      let rec = 0, desp = 0, aj = 0; for (const t of txs || []) { const v = Number(t.amount); if (t.type === "receita") rec += v; else if (t.type === "despesa") desp += v; else if (t.type === "ajuste") aj += v; }
      const linhas: string[] = []; let pr = 0, pd = 0;
      for (const b of (bs || []).filter((b: any) => (!b.start_month || b.start_month <= m) && (!b.end_month || b.end_month >= m)).sort((x: any, y: any) => x.day - y.day)) {
        const st = (sts || []).find((s: any) => s.bill_id === b.id), v = st?.amount != null ? Number(st.amount) : Number(b.amount), pago = st?.status === "pago", d = st?.day || b.day;
        if (!pago) { if (b.kind === "salario") pr += v; else pd += v; }
        linhas.push(`${b.id} | dia ${d} | ${b.name} | ${b.kind === "salario" ? "+" : "−"}${brl(v)} | ${pago ? "CONFIRMADO" : "pendente"}`);
      }
      const real = rec - desp + aj, est = real + pr - pd;
      return `Mês ${m}\nSaldo real (confirmado): ${brl(real)}  [receitas ${brl(rec)} − despesas ${brl(desp)}]\nA receber (pendente): ${brl(pr)} | A pagar (pendente): ${brl(pd)}\nSaldo estimado: ${brl(est)}\n\nContas do mês:\n` + (linhas.join("\n") || "nenhuma");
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
    if (r.method === "initialize") return { jsonrpc: "2.0", id, result: { protocolVersion: r.params?.protocolVersion || "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "pulso-mcp", version: "1.2.0" } } };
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
