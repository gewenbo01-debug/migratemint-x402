import { CANONICAL_URL, PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  auditSqlMigration,
  calculateMigrationTco,
  getSampleAudit,
  getSampleRewrite,
  synthesizeSafeRollout,
  validateMigrationInput,
} from "./migrateEngine.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "audit_sql_migration",
    description:
      "Deterministic 10-rule PostgreSQL, Prisma, Drizzle & Supabase SQL migration auditor catching non-concurrent indexes, table-rewriting ALTER COLUMN TYPE, unguarded ADD CONSTRAINT, missing lock_timeout, DROP COLUMN, and transaction-block CONCURRENTLY traps.",
    annotations: {
      title: "10-Rule Zero-Downtime SQL Migration Audit",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        sqlText: { type: "string", maxLength: 262144, description: "SQL migration script text" },
        dialect: { type: "string", description: "SQL dialect (postgres, supabase, prisma, drizzle)" },
        environment: { type: "string", description: "Target environment label (production, staging, ci)" },
        sample: { type: "boolean", description: "Return calibrated Prisma/Supabase blocking migration audit sample" },
      },
    },
  },
  {
    name: "synthesize_safe_rollout",
    description:
      "Rewrite blocking SQL DDL into a 3-phase Expand-Contract rollout (lock_timeout + NOT VALID constraints, autocommit CREATE INDEX CONCURRENTLY, batched 1,000-row backfills, and rollback SQL).",
    annotations: {
      title: "3-Phase Expand-Contract Migration Rewriter",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        sqlText: { type: "string", maxLength: 262144, description: "Raw SQL migration script text" },
        dialect: { type: "string", description: "SQL dialect (postgres, prisma, drizzle)" },
        sample: { type: "boolean", description: "Return calibrated 3-phase expand-contract SQL rewrite sample" },
      },
    },
  },
  {
    name: "calculate_migration_tco",
    description:
      "Calculate annual SaaS & outage savings comparing Bytebase ($99/mo) or Atlas Pro ($9-$99/seat/mo) vs $0/mo self-hosted MigrateMint.",
    annotations: {
      title: "Migration Governance TCO Calculator",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        developers: { type: "number", minimum: 1, description: "Number of backend/full-stack developers" },
        monthlySaasPerSeatUsd: { type: "number", minimum: 0, description: "Monthly schema SaaS fee per seat" },
        deploymentsPerMonth: { type: "number", minimum: 1, description: "Production DB migrations per month" },
        estimatedOutageCostUsd: { type: "number", minimum: 0, description: "Cost per lock-induced production outage" },
      },
    },
  },
  {
    name: "get_migratemint_health",
    description: "Check MigrateMint x402 service health, Base USDC treasury address & SQL lock-audit readiness.",
    annotations: {
      title: "MigrateMint Service Health",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
];

export const MCP_TOOLS = TOOL_LIST;

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

async function runWithOptionalX402({ headers, baseUrl, pathname, amountAtomic, description, runner }) {
  const paymentPayload = extractPaymentHeader(headers);
  if (paymentPayload) {
    const resourceUrl = `${baseUrl}${pathname}`;
    const settled = await verifyAndSettleX402({ paymentPayload, amountAtomic, resourceUrl, description });
    if (!settled.ok) {
      return {
        isError: true,
        content: [{ type: "text", text: JSON.stringify(buildPaymentRequiredBody({ amountAtomic, resourceUrl, description })) }],
      };
    }
  }
  const output = await runner();
  return {
    content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
  };
}

const SUPPORTED_PROTOCOL_VERSIONS = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INSTRUCTIONS =
  "Use get_migratemint_health, audit_sql_migration, synthesize_safe_rollout, and calculate_migration_tco to detect Postgres/Prisma/Drizzle ACCESS EXCLUSIVE table locks and synthesize 3-phase expand-contract SQL rollouts. Sample queries run free; paid x402 headers settle via Base USDC.";

export async function handleMcpRequest(rpc, { baseUrl = CANONICAL_URL, headers = {} } = {}) {
  if (!rpc || typeof rpc !== "object") {
    return jsonRpcError(null, -32600, "Invalid JSON-RPC request");
  }

  const { id, method, params } = rpc;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "initialize") {
    const requested = typeof params?.protocolVersion === "string" ? params.protocolVersion.trim() : "";
    const negotiated = SUPPORTED_PROTOCOL_VERSIONS.includes(requested) ? requested : SUPPORTED_PROTOCOL_VERSIONS[0];
    return jsonRpcResult(id, {
      protocolVersion: negotiated,
      capabilities: { tools: { listChanged: false } },
      serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
      instructions: SERVER_INSTRUCTIONS,
    });
  }

  if (method === "ping") {
    return jsonRpcResult(id, {});
  }

  if (method === "tools/list") {
    return jsonRpcResult(id, { tools: TOOL_LIST });
  }

  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments || {};

    if (name === "get_migratemint_health") {
      return jsonRpcResult(id, {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              ok: true,
              service: SERVICE_NAME,
              version: SERVICE_VERSION,
              canonicalUrl: baseUrl,
              tools: TOOL_LIST.map((t) => t.name),
            }),
          },
        ],
      });
    }

    if (name === "audit_sql_migration") {
      const result = await runWithOptionalX402({
        headers,
        baseUrl,
        pathname: "/api/migrate/audit",
        amountAtomic: PRICING.auditAtomic,
        description: "10-Rule Zero-Downtime SQL Migration Lock Audit ($0.002 Base USDC)",
        runner: async () => {
          if (args.sample || !args.sqlText) return getSampleAudit("prisma_blocking_ddl");
          const check = validateMigrationInput(args);
          if (!check.ok) return { ok: false, error: check.error };
          return auditSqlMigration(args);
        },
      });
      return jsonRpcResult(id, result);
    }

    if (name === "synthesize_safe_rollout") {
      const result = await runWithOptionalX402({
        headers,
        baseUrl,
        pathname: "/api/migrate/rewrite",
        amountAtomic: PRICING.rewriteAtomic,
        description: "3-Phase Expand-Contract Safe SQL Migration Rewriter ($0.003 Base USDC)",
        runner: async () => {
          if (args.sample || !args.sqlText) return getSampleRewrite("prisma_blocking_ddl");
          const check = validateMigrationInput(args);
          if (!check.ok) return { ok: false, error: check.error };
          return synthesizeSafeRollout(args);
        },
      });
      return jsonRpcResult(id, result);
    }

    if (name === "calculate_migration_tco") {
      const result = await runWithOptionalX402({
        headers,
        baseUrl,
        pathname: "/api/migrate/tco",
        amountAtomic: PRICING.tcoAtomic,
        description: "Database Migration Governance TCO Calculator ($0.002 Base USDC)",
        runner: async () => calculateMigrationTco(args),
      });
      return jsonRpcResult(id, result);
    }

    return jsonRpcError(id, -32601, `Unknown tool: ${name}`);
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}
