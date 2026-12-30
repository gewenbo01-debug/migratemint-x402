import assert from "node:assert/strict";
import http from "node:http";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  SAMPLE_BLOCKING_DDL_SQL,
  SAMPLE_DRIZZLE_BACKFILL_SQL,
  SAMPLE_SAFE_EXPAND_SQL,
  SAMPLE_TX_CONCURRENT_TRAP_SQL,
  auditSqlMigration,
  calculateMigrationTco,
  synthesizeSafeRollout,
} from "../src/migrateEngine.js";
import { MIGRATEMINT_GUIDES, PAY_TO_ADDRESS, PRICING } from "../src/config.js";
import { routeRequest } from "../src/router.js";
import { buildZipBuffer, evaluateTransferReceipt, signKitToken, verifyKitToken } from "../src/txVerifier.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, "..");

// 1. Deterministic 10-rule SQL migration safety engine tests
{
  const blocked = auditSqlMigration({ sqlText: SAMPLE_BLOCKING_DDL_SQL });
  assert.equal(blocked.verdict, "BLOCK");
  assert.ok(blocked.findings.some((f) => f.ruleId === "MIG-01"));
  assert.ok(blocked.findings.some((f) => f.ruleId === "MIG-02"));
  assert.ok(blocked.findings.some((f) => f.ruleId === "MIG-03"));
  assert.ok(blocked.findings.some((f) => f.ruleId === "MIG-04"));
  assert.ok(blocked.findings.some((f) => f.ruleId === "MIG-05"));
  assert.ok(blocked.findings.some((f) => f.ruleId === "MIG-09"));

  const drizzle = auditSqlMigration({ sqlText: SAMPLE_DRIZZLE_BACKFILL_SQL });
  assert.equal(drizzle.verdict, "BLOCK");
  assert.ok(drizzle.findings.some((f) => f.ruleId === "MIG-06"));
  assert.ok(drizzle.findings.some((f) => f.ruleId === "MIG-07"));
  assert.ok(drizzle.findings.some((f) => f.ruleId === "MIG-08"));
  assert.ok(drizzle.findings.some((f) => f.ruleId === "MIG-10"));

  const txTrap = auditSqlMigration({ sqlText: SAMPLE_TX_CONCURRENT_TRAP_SQL });
  assert.equal(txTrap.verdict, "BLOCK");
  assert.ok(txTrap.findings.some((f) => f.ruleId === "MIG-10"));

  const safe = auditSqlMigration({ sqlText: SAMPLE_SAFE_EXPAND_SQL });
  assert.equal(safe.verdict, "PASS");
  assert.equal(safe.safetyScore, 100);

  const rollout = synthesizeSafeRollout({ sqlText: SAMPLE_BLOCKING_DDL_SQL });
  assert.ok(rollout.phases.phase1ExpandSql.includes("SET lock_timeout = '2s'"));
  assert.ok(rollout.phases.phase1ExpandSql.includes("NOT VALID"));
  assert.ok(rollout.phases.phase1ConcurrentIndexSql.includes("CREATE INDEX CONCURRENTLY"));
  assert.ok(rollout.phases.phase2BackfillSql.includes("LIMIT 1000"));
  assert.ok(rollout.phases.phase3ContractSql.includes("VALIDATE CONSTRAINT"));
}

// 2. TCO, ZIP, Token & On-chain ERC-20 receipt verification tests
{
  const tco = calculateMigrationTco({ developers: 5, monthlySaasPerSeatUsd: 29, deploymentsPerMonth: 40 });
  assert.equal(tco.annualSaasTaxUsd, 1740);
  assert.ok(tco.netFirstYearSavingsUsd > 4000);

  const zip = buildZipBuffer();
  assert.equal(zip.slice(0, 2).toString(), "PK");

  const tok = signKitToken({ txHash: "0x" + "a".repeat(64), chain: "base", symbol: "USDC", amountUsd: 19 });
  const v = verifyKitToken(tok);
  assert.equal(v.valid, true);

  const receipt = {
    status: "0x1",
    transactionHash: "0x" + "b".repeat(64),
    logs: [
      {
        address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        topics: [
          "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
          "0x" + "0".repeat(24) + "1".repeat(40),
          "0x" + "0".repeat(24) + PAY_TO_ADDRESS.slice(2).toLowerCase(),
        ],
        data: "0x" + (19_000_000n).toString(16),
      },
    ],
  };
  const ev = evaluateTransferReceipt({ receipt, chainKey: "base", minUsd: PRICING.kitUsd });
  assert.equal(ev.ok, true);
  assert.equal(ev.amountUsd, 19);
}

// 3. HTTP + x402 402-first + MCP integration tests
{
  const srv = http.createServer((req, res) => routeRequest(req, res));
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const port = srv.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    const getPaths = [
      "/",
      "/icon.svg",
      "/robots.txt",
      "/sitemap.xml",
      "/llms.txt",
      "/openapi.json",
      "/.well-known/x402.json",
      "/.well-known/mcp.json",
      "/api/health",
      "/api/kit-manifest",
      "/api/sample/audit",
      "/api/sample/rewrite",
      "/api/sample/tco",
      "/api/sample/fixtures",
      "/api/sample-kit",
      "/badge.svg",
      "/report",
      ...MIGRATEMINT_GUIDES.map((g) => `/guides/${g.slug}`),
    ];
    for (const p of getPaths) {
      const r = await fetch(`${base}${p}`);
      assert.equal(r.status, 200, `GET ${p} failed`);
      const h = await fetch(`${base}${p}`, { method: "HEAD" });
      assert.equal(h.status, 200, `HEAD ${p} failed`);
    }

    for (const p of ["/api/migrate/audit", "/api/migrate/rewrite", "/api/migrate/tco"]) {
      const r = await fetch(`${base}${p}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      assert.equal(r.status, 402, `POST ${p} should return 402`);
      assert.ok(r.headers.get("payment-required"), `Missing PAYMENT-REQUIRED on ${p}`);
    }
    const rFix = await fetch(`${base}/api/migrate/fixtures`);
    assert.equal(rFix.status, 402);

    const mcpRes = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    assert.equal(mcpRes.status, 200);
    const mcpJson = await mcpRes.json();
    assert.equal(mcpJson.result.tools.length, 4);
    for (const t of mcpJson.result.tools) {
      assert.equal(t.annotations.readOnlyHint, true);
    }

    const callRes = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "synthesize_safe_rollout", arguments: { sample: true } },
      }),
    });
    const callJson = await callRes.json();
    assert.ok(callJson.result.content[0].text.includes("CREATE INDEX CONCURRENTLY"));
  } finally {
    srv.close();
  }
}

// 4. CLI & stdio MCP round-trip test
{
  const cliPath = path.join(PROJECT_ROOT, "bin", "cli.mjs");
  const auditCli = spawnSync("node", [cliPath, "--audit", "--sample"], { encoding: "utf8" });
  assert.equal(auditCli.status, 1);
  assert.ok(auditCli.stdout.includes("MIG-01"));

  const rewriteCli = spawnSync("node", [cliPath, "--rewrite", "--sample"], { encoding: "utf8" });
  assert.equal(rewriteCli.status, 0);
  assert.ok(rewriteCli.stdout.includes("phase1ExpandSql"));

  const stdioCli = spawnSync(
    "node",
    [cliPath, "--stdio"],
    {
      input: JSON.stringify({ jsonrpc: "2.0", id: 9, method: "tools/list" }) + "\n",
      encoding: "utf8",
    }
  );
  assert.equal(stdioCli.status, 0);
  assert.ok(stdioCli.stdout.includes("audit_sql_migration"));
}

console.log("MigrateMint x402 verification passed (all unit, HTTP, x402, MCP, and CLI checks).");
