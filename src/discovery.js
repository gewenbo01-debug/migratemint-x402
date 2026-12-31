import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  GITHUB_REPO_URL,
  HUB_URL,
  MIGRATEMINT_GUIDES,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import {
  calculateMigrationTco,
  generateMigrationFixtures,
  getSampleAudit,
  getSampleRewrite,
} from "./migrateEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      extra: {
        name: "USD Coin",
        version: "2",
        resource: resourceUrl,
        description,
      },
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "POST",
      url: `${baseUrl}/api/migrate/audit`,
      pricing: "$0.002 USDC (Base)",
      description:
        "10-rule Postgres, Prisma, Drizzle & Supabase zero-downtime SQL migration lock auditor ($0.002 Base USDC)",
      accepts: buildAccept(
        PRICING.auditAtomic,
        "10-Rule Zero-Downtime SQL Migration Lock Audit ($0.002 Base USDC)",
        `${baseUrl}/api/migrate/audit`
      ),
    },
    {
      method: "POST",
      url: `${baseUrl}/api/migrate/rewrite`,
      pricing: "$0.003 USDC (Base)",
      description:
        "Synthesize 3-phase Expand-Contract SQL rollout with lock_timeout, NOT VALID constraints, and batched backfills ($0.003 Base USDC)",
      accepts: buildAccept(
        PRICING.rewriteAtomic,
        "3-Phase Expand-Contract Safe SQL Migration Rewriter ($0.003 Base USDC)",
        `${baseUrl}/api/migrate/rewrite`
      ),
    },
    {
      method: "POST",
      url: `${baseUrl}/api/migrate/tco`,
      pricing: "$0.002 USDC (Base)",
      description:
        "Compute annual Bytebase/Atlas Pro seat & outage savings vs self-hosted MigrateMint ($0.002 Base USDC)",
      accepts: buildAccept(
        PRICING.tcoAtomic,
        "Database Migration Governance TCO Calculator ($0.002 Base USDC)",
        `${baseUrl}/api/migrate/tco`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/migrate/fixtures`,
      pricing: "$0.002 USDC (Base)",
      description:
        "Calibrated Prisma, Drizzle, and Postgres migration safety benchmark fixtures ($0.002 Base USDC)",
      accepts: buildAccept(
        PRICING.fixturesAtomic,
        "Calibrated SQL Migration Safety Fixtures ($0.002 Base USDC)",
        `${baseUrl}/api/migrate/fixtures`
      ),
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — Zero-Downtime SQL Migration Lock Auditor & Expand-Contract Rewriter`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/audit`,
    resources: endpoints.map((e) => e.url),
    accepts: endpoints[0].accepts,
    endpoints,
    discovery: {
      mcp: `${baseUrl}/mcp`,
      mcpManifest: `${baseUrl}/.well-known/mcp.json`,
      openapi: `${baseUrl}/openapi.json`,
      llms: `${baseUrl}/llms.txt`,
    },
    hub: HUB_URL,
  };
}

export function buildMcpManifest(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_ID,
    displayName: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Zero-DB Postgres, Prisma, Drizzle & Supabase SQL migration lock auditor, 3-phase expand-contract rewriter & Atlas/Bytebase TCO gate via x402 ($0.002), MCP & CLI.",
    url: baseUrl,
    mcpEndpoint: `${baseUrl}/mcp`,
    transport: "streamable-http",
    protocolVersions: ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"],
    repository: GITHUB_REPO_URL,
    payment: {
      protocol: "x402",
      network: "eip155:8453",
      payTo: PAY_TO_ADDRESS,
      portal: PAYMENT_PORTAL,
    },
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  const sampleAudit = getSampleAudit("prisma_blocking_ddl");
  const sampleRewrite = getSampleRewrite("prisma_blocking_ddl");
  const sampleTco = calculateMigrationTco({ developers: 5, monthlySaasPerSeatUsd: 29, deploymentsPerMonth: 40 });
  const sampleFixtures = generateMigrationFixtures();

  return {
    openapi: "3.1.0",
    info: {
      title: SERVICE_NAME,
      version: SERVICE_VERSION,
      description:
        "Deterministic Postgres, Prisma, Drizzle & Supabase SQL migration lock auditor, 3-phase expand-contract rewriter & TCO advisor.",
      contact: { name: "Psyverse", url: PAYMENT_PORTAL },
      "x-guidance": `1. Test FREE /api/health, /api/sample/audit, /api/sample/rewrite, /api/sample/tco, or /mcp first. 2. Paid x402 routes require EIP-3009 Base USDC to ${PAY_TO_ADDRESS} via PAYMENT-SIGNATURE ($0.002-$0.003). 3. Self-host the $19 MigrateMint Kit via POST /api/verify-tx.`,
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "getHealth",
          summary: "Free health & capability check",
          security: [],
          responses: { "200": { description: "Healthy" } },
        },
      },
      "/api/sample/audit": {
        get: {
          operationId: "getSampleAudit",
          summary: "Free calibrated SQL migration lock audit sample",
          security: [],
          responses: { "200": { description: "Sample audit JSON", content: { "application/json": { example: sampleAudit } } } },
        },
      },
      "/api/sample/rewrite": {
        get: {
          operationId: "getSampleRewrite",
          summary: "Free calibrated 3-phase expand-contract SQL rewrite sample",
          security: [],
          responses: { "200": { description: "Sample rewrite JSON", content: { "application/json": { example: sampleRewrite } } } },
        },
      },
      "/api/sample/tco": {
        get: {
          operationId: "getSampleTco",
          summary: "Free Atlas/Bytebase vs MigrateMint TCO math",
          security: [],
          responses: { "200": { description: "Sample TCO JSON", content: { "application/json": { example: sampleTco } } } },
        },
      },
      "/api/migrate/audit": {
        post: {
          operationId: "auditSqlMigration",
          summary: "10-rule SQL migration lock & outage audit ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: ["x402"],
            pricingMode: "fixed",
            price: { amount: PRICING.auditAtomic, currency: "USDC", network: "eip155:8453" },
          },
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    sqlText: { type: "string" },
                    dialect: { type: "string" },
                    environment: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Audit result", content: { "application/json": { example: sampleAudit } } },
            "402": { description: "x402 Payment Required" },
          },
        },
      },
      "/api/migrate/rewrite": {
        post: {
          operationId: "synthesizeSafeRollout",
          summary: "Synthesize 3-phase expand-contract SQL rollout ($0.003 Base USDC)",
          "x-payment-info": {
            protocols: ["x402"],
            pricingMode: "fixed",
            price: { amount: PRICING.rewriteAtomic, currency: "USDC", network: "eip155:8453" },
          },
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    sqlText: { type: "string" },
                    dialect: { type: "string" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "3-phase rollout JSON", content: { "application/json": { example: sampleRewrite } } },
            "402": { description: "x402 Payment Required" },
          },
        },
      },
      "/api/migrate/tco": {
        post: {
          operationId: "calculateMigrationTco",
          summary: "Migration governance TCO savings calculator ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: ["x402"],
            pricingMode: "fixed",
            price: { amount: PRICING.tcoAtomic, currency: "USDC", network: "eip155:8453" },
          },
          requestBody: {
            required: false,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    developers: { type: "number" },
                    monthlySaasPerSeatUsd: { type: "number" },
                    deploymentsPerMonth: { type: "number" },
                    estimatedOutageCostUsd: { type: "number" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "TCO breakdown", content: { "application/json": { example: sampleTco } } },
            "402": { description: "x402 Payment Required" },
          },
        },
      },
      "/api/migrate/fixtures": {
        get: {
          operationId: "getMigrationFixtures",
          summary: "Calibrated Prisma/Drizzle/Postgres migration safety fixtures ($0.002 Base USDC)",
          "x-payment-info": {
            protocols: ["x402"],
            pricingMode: "fixed",
            price: { amount: PRICING.fixturesAtomic, currency: "USDC", network: "eip155:8453" },
          },
          responses: {
            "200": { description: "Fixtures payload", content: { "application/json": { example: sampleFixtures } } },
            "402": { description: "x402 Payment Required" },
          },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  const guideLines = MIGRATEMINT_GUIDES.map((g) => `- ${baseUrl}/guides/${g.slug} — ${g.title}`).join("\n");
  return `# ${SERVICE_NAME}
> Deterministic Postgres, Prisma, Drizzle & Supabase zero-downtime SQL migration lock auditor, 3-phase expand-contract rewriter & Bytebase/Atlas ($99/mo) TCO alternative.

- Live Studio: ${baseUrl}/
- Remote MCP (Streamable HTTP): ${baseUrl}/mcp
- x402 Discovery: ${baseUrl}/.well-known/x402.json
- OpenAPI 3.1: ${baseUrl}/openapi.json
- Free Sample Audit: ${baseUrl}/api/sample/audit
- Free Sample Rewrite: ${baseUrl}/api/sample/rewrite
- Paid x402 Endpoints (Base USDC eip155:8453, payTo ${PAY_TO_ADDRESS}):
  - POST ${baseUrl}/api/migrate/audit ($0.002)
  - POST ${baseUrl}/api/migrate/rewrite ($0.003)
  - POST ${baseUrl}/api/migrate/tco ($0.002)
  - GET ${baseUrl}/api/migrate/fixtures ($0.002)
- Self-Hosted MIT Kit ($19 one-time): ${baseUrl}/#kit
- All-126-Kit Sovereign AI Bundle ($59): ${HUB_URL}
- CLI / stdio MCP: npx -y github:gewenbo01-debug/migratemint-x402 --stdio

## Guides
${guideLines}
`;
}
