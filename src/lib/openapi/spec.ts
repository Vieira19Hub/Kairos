export const openapiSpec = {
  openapi: "3.1.0",
  info: {
    title: "Kairos API",
    version: "3.5.2",
    description:
      "AI Gateway com SSE, Smart Routing, MCP e OAuth. Route qualquer LLM através de um endpoint único.",
    contact: { email: "admin@kairos.dev", url: "https://github.com/Vieira19Hub/Kairos" },
    license: { name: "MIT", url: "https://github.com/Vieira19Hub/Kairos/blob/main/LICENSE" },
  },
  servers: [{ url: "http://localhost:20128", description: "Local" }],
  tags: [
    { name: "AI", description: "Chat Completions e streaming SSE (OpenAI-compatible)" },
    { name: "Auth", description: "Autenticação OAuth (Google/GitHub) e password" },
    { name: "Admin", description: "Gestão de utilizadores e providers" },
    { name: "Compliance", description: "Audit log SOC2, GDPR, Key TTL" },
    { name: "Health", description: "Health checks e métricas Prometheus" },
  ],
  paths: {
    "/api/health": {
      get: {
        tags: ["Health"],
        summary: "Health check completo",
        description:
          "Verifica estado da base de dados, API keys e Secrets Manager. Retorna 503 se houver erros.",
        responses: {
          "200": {
            description: "Sistema saudável",
            content: { "application/json": { schema: { type: "object" } } },
          },
          "503": {
            description: "Sistema degradado ou com erros",
            content: { "application/json": { schema: { type: "object" } } },
          },
        },
      },
    },
    "/api/metrics": {
      get: {
        tags: ["Health"],
        summary: "Métricas Prometheus",
        description:
          "Endpoint compatível com Prometheus para scraping. Protegido por METRICS_SECRET se configurado.",
        security: [],
        responses: {
          "200": {
            description: "Métricas em formato Prometheus (text/plain)",
            content: { "text/plain": { schema: { type: "string" } } },
          },
          "401": { description: "Token inválido quando METRICS_SECRET está configurado" },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Login com password",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email", description: "Email do utilizador" },
                  password: { type: "string", description: "Password" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Login com sucesso — JWT em cookie HttpOnly" },
          "401": { description: "Credenciais inválidas" },
        },
      },
    },
    "/v1/chat/completions": {
      post: {
        tags: ["AI"],
        summary: "Chat Completions (OpenAI-compatible)",
        description:
          "Endpoint compatível com a API OpenAI. Suporta streaming SSE, tools, vision e todas as funcionalidades avançadas.",
        security: [{ ApiKeyAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["model", "messages"],
                properties: {
                  model: {
                    type: "string",
                    example: "claude-sonnet-4-20250514",
                    description: "ID do modelo",
                  },
                  messages: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        role: { type: "string", enum: ["system", "user", "assistant", "tool"] },
                        content: { type: ["string", "array"] },
                        name: { type: "string" },
                      },
                    },
                  },
                  stream: { type: "boolean", default: false, description: "Streaming SSE" },
                  temperature: { type: "number", minimum: 0, maximum: 2, default: 1 },
                  max_tokens: { type: "integer", description: "Máximo de tokens de output" },
                  tools: { type: "array", description: "Ferramentas (MCP tools)" },
                  tool_choice: { type: ["string", "object"] },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Resposta completa ou stream SSE" },
          "400": { description: "Request inválido" },
          "401": { description: "API key inválida" },
          "429": { description: "Rate limit excedido" },
          "503": { description: "Provider indisponível — fallback automático" },
        },
      },
    },
    "/api/admin/audit": {
      get: {
        tags: ["Compliance"],
        summary: "Query do audit log",
        description:
          "Lista entradas do audit log com filtros. Requer autenticação de admin (cookie auth_token).",
        security: [{ CookieAuth: [] }],
        parameters: [
          {
            name: "actorId",
            in: "query",
            schema: { type: "string" },
            description: "Filtrar por ID do actor",
          },
          {
            name: "action",
            in: "query",
            schema: { type: "string" },
            description: "Filtrar por tipo de acção",
          },
          {
            name: "resource",
            in: "query",
            schema: { type: "string" },
            description: "Filtrar por recurso",
          },
          {
            name: "severity",
            in: "query",
            schema: { type: "string", enum: ["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] },
          },
          {
            name: "from",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Data de início",
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Data de fim",
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 50 },
            description: "Limite de resultados",
          },
          {
            name: "offset",
            in: "query",
            schema: { type: "integer", default: 0 },
            description: "Offset para paginação",
          },
        ],
        responses: {
          "200": { description: "Entradas do audit log com total e metadata" },
          "401": { description: "Não autenticado" },
          "403": { description: "Sem permissão de admin" },
        },
      },
    },
    "/api/admin/keys/ttl": {
      get: {
        tags: ["Compliance"],
        summary: "Status das API keys",
        description:
          "Lista estado de expiração de todas as API keys de providers. Requer autenticação de admin.",
        security: [{ CookieAuth: [] }],
        responses: {
          "200": { description: "Lista de status das keys com TTL" },
          "401": { description: "Não autenticado" },
          "403": { description: "Sem permissão de admin" },
        },
      },
      post: {
        tags: ["Compliance"],
        summary: "Definir TTL de uma key",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["keyId", "rotationDays"],
                properties: {
                  keyId: { type: "string" },
                  rotationDays: { type: "integer", minimum: 1 },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "TTL actualizado" },
          "401": { description: "Não autenticado" },
        },
      },
    },
    "/api/admin/gdpr/export": {
      get: {
        tags: ["Compliance"],
        summary: "Exportar dados de utilizador (GDPR Art. 15/20)",
        description:
          "Exporta todos os dados pessoais de um utilizador em JSON. Requer autenticação de admin.",
        security: [{ CookieAuth: [] }],
        parameters: [
          {
            name: "userId",
            in: "query",
            required: true,
            schema: { type: "string" },
            description: "ID do utilizador",
          },
        ],
        responses: {
          "200": { description: "JSON download com perfil e histórico de auditoria" },
          "400": { description: "userId obrigatório" },
        },
      },
    },
    "/api/admin/gdpr/erase": {
      post: {
        tags: ["Compliance"],
        summary: "Anonimizar dados de utilizador (GDPR Art. 17)",
        description:
          "Anonimiza dados pessoais保留 audit logs. Requer confirmação com confirm: 'ERASE_USER_DATA'.",
        security: [{ CookieAuth: [] }],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["userId", "confirm"],
                properties: {
                  userId: { type: "string" },
                  confirm: { type: "string", const: "ERASE_USER_DATA" },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Dados anonimizados com sucesso" },
          "400": { description: "Confirmação obrigatória ou userId em falta" },
          "403": { description: "Sem permissão de admin" },
        },
      },
    },
    "/api/admin/secrets/status": {
      get: {
        tags: ["Compliance"],
        summary: "Status do Secrets Manager",
        description:
          "Retorna estado do orchestrator de secrets (Doppler/AWS/Vault/Env) com cache info.",
        security: [{ CookieAuth: [] }],
        responses: {
          "200": { description: "Status completo com providers e cache" },
        },
      },
    },
    "/api/admin/users": {
      get: {
        tags: ["Admin"],
        summary: "Listar utilizadores admin",
        security: [{ CookieAuth: [] }],
        responses: {
          "200": { description: "Lista de utilizadores" },
          "403": { description: "Apenas admins" },
        },
      },
      patch: {
        tags: ["Admin"],
        summary: "Gerir utilizador (desactivar, reativar, mudar role)",
        security: [{ CookieAuth: [] }],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["userId", "action"],
                properties: {
                  userId: { type: "string" },
                  action: { type: "string", enum: ["deactivate", "reactivate"] },
                  role: { type: "string", enum: ["admin", "editor", "viewer"] },
                },
              },
            },
          },
        },
        responses: {
          "200": { description: "Operação realizada" },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      ApiKeyAuth: {
        type: "apiKey",
        in: "header",
        name: "Authorization",
        description: "Bearer token ou API key",
      },
      CookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "auth_token",
        description: "JWT cookie HttpOnly",
      },
    },
  },
};
