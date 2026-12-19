# PULSO MCP

Servidor MCP (HTTP / JSON-RPC) rodando como Supabase Edge Function `pulso-mcp`.

- Endereço do conector (OAuth, cole só isto na IA): https://pulso.andersontressoldi7.workers.dev/mcp
- Função no Supabase: https://dbpcyvbddddrpokzegtv.supabase.co/functions/v1/pulso-mcp (o Worker `src/worker.js` faz a descoberta OAuth na raiz do domínio e repassa as chamadas)
- Autorização: `/oauth/authorize` abre `pulso/autorizar.html`, onde você entra e aprova; o código vira um token pessoal (PKCE S256).
- Autenticação: `Authorization: Bearer pulso_...` (token pessoal gerado no app em Outros > MCP Universal). O banco guarda só o hash SHA-256; revogar apaga todos os tokens da conta.
- Tabela `pulso_tokens` + funções `pulso_create_token`, `pulso_revoke_tokens`, `pulso_token_count` (security definer, só `authenticated`).

Ferramentas: registrar_lancamento_rapido, registrar_lote_lancamentos, registrar_ajuste_saldo, registrar_refeicao, registrar_agua, marcar_presenca_academia, solicitar_exclusao_pendente (nunca apaga), listar_registros (com IDs), editar_lancamento, editar_refeicao.

Conectar no Claude: Configurações > Conectores > Adicionar conector personalizado, com a URL acima e o cabeçalho Authorization.
