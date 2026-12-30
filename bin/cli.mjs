#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { handleMcpRequest } from "../src/mcp.js";
import {
  auditSqlMigration,
  calculateMigrationTco,
  generateMigrationFixtures,
  getSampleAudit,
  getSampleRewrite,
  synthesizeSafeRollout,
} from "../src/migrateEngine.js";

const args = process.argv.slice(2);

function getArg(flag, fallback = null) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && args[idx + 1] && !args[idx + 1].startsWith("--")) return args[idx + 1];
  return fallback;
}

if (args.includes("--stdio")) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const rpc = JSON.parse(trimmed);
      const reply = await handleMcpRequest(rpc);
      if (reply !== null) process.stdout.write(`${JSON.stringify(reply)}\n`);
    } catch (err) {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } })}\n`
      );
    }
  });
} else if (args.includes("--scan-dir")) {
  const rootDir = path.resolve(getArg("--scan-dir", "."));
  const files = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", ".git", ".next", "dist"].includes(ent.name)) continue;
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (/\.sql$/i.test(ent.name)) files.push(p);
    }
  }
  if (fs.existsSync(rootDir)) walk(rootDir);
  const combined = files.slice(0, 40).map((f) => fs.readFileSync(f, "utf8")).join("\n");
  const out = combined.trim()
    ? auditSqlMigration({ sqlText: combined, environment: "ci-scan-dir" })
    : { ok: true, verdict: "PASS", safetyScore: 100, findingsCount: 0, findings: [] };
  console.log(JSON.stringify({ scannedFiles: files.length, ...out }, null, 2));
  if (out.verdict === "BLOCK") process.exitCode = 1;
} else if (args.includes("--audit")) {
  const target = getArg("--audit");
  if (args.includes("--sample") || !target) {
    const out = getSampleAudit("prisma_blocking_ddl");
    console.log(JSON.stringify(out, null, 2));
    if (out.verdict === "BLOCK") process.exitCode = 1;
  } else {
    const sqlText = fs.existsSync(target) ? fs.readFileSync(target, "utf8") : target;
    const out = auditSqlMigration({ sqlText });
    console.log(JSON.stringify(out, null, 2));
    if (out.verdict === "BLOCK") process.exitCode = 1;
  }
} else if (args.includes("--rewrite")) {
  if (args.includes("--sample")) {
    console.log(JSON.stringify(getSampleRewrite("prisma_blocking_ddl"), null, 2));
  } else {
    const target = getArg("--rewrite");
    const sqlText = target && fs.existsSync(target) ? fs.readFileSync(target, "utf8") : target || "";
    console.log(JSON.stringify(synthesizeSafeRollout({ sqlText }), null, 2));
  }
} else if (args.includes("--tco")) {
  console.log(
    JSON.stringify(
      calculateMigrationTco({
        developers: Number(getArg("--devs", "5")),
        monthlySaasPerSeatUsd: Number(getArg("--seat", "29")),
        deploymentsPerMonth: Number(getArg("--deploys", "40")),
      }),
      null,
      2
    )
  );
} else if (args.includes("--fixtures")) {
  console.log(JSON.stringify(generateMigrationFixtures(), null, 2));
} else {
  console.log(`MigrateMint x402 CLI (https://migratemint.psyverse.fun)
Usage:
  migratemint-x402 --stdio
  migratemint-x402 --audit --sample
  migratemint-x402 --rewrite --sample
  migratemint-x402 --scan-dir ./prisma/migrations
  migratemint-x402 --tco --devs 5 --seat 29
`);
}
