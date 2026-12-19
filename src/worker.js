// Worker do site: serve os arquivos estáticos e, para o MCP do PULSO, faz a descoberta OAuth
// (/.well-known na raiz do domínio) e repassa as chamadas para a Edge Function do Supabase.
const FN = "https://dbpcyvbddddrpokzegtv.supabase.co/functions/v1/pulso-mcp";
const json = (o) => new Response(JSON.stringify(o), { headers: { "content-type": "application/json", "access-control-allow-origin": "*", "cache-control": "public, max-age=300" } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url), p = url.pathname, origin = url.origin;
    if (p.startsWith("/.well-known/oauth-protected-resource"))
      return json({ resource: origin + "/mcp", authorization_servers: [origin], bearer_methods_supported: ["header"] });
    if (p.startsWith("/.well-known/oauth-authorization-server"))
      return json({
        issuer: origin, authorization_endpoint: origin + "/oauth/authorize", token_endpoint: origin + "/oauth/token",
        registration_endpoint: origin + "/oauth/register", response_types_supported: ["code"], grant_types_supported: ["authorization_code"],
        code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"],
      });
    if (p === "/oauth/authorize") return Response.redirect(origin + "/autorizar.html" + url.search, 302);
    if (p === "/mcp" || p === "/oauth/register" || p === "/oauth/token") {
      const target = FN + (p === "/mcp" ? "" : p);
      const r = new Request(target, request); r.headers.set("x-public-origin", origin); return fetch(r);
    }
    return env.ASSETS.fetch(request);
  },
};
