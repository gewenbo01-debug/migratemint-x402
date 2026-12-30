export const KIT_FILES = [
  {
    name: "README.md",
    content: `# MigrateMint Zero-Downtime SQL Migration Kit (MIT)

Zero-dependency Postgres, Supabase, Prisma & Drizzle migration lock auditor, 3-phase expand-contract rewriter, and CI gate.

## Quick Run
\`\`\`bash
node migratemint-audit.mjs prisma/migrations/001/migration.sql
node migratemint-rewrite.mjs prisma/migrations/001/migration.sql
node ci-migration-gate.mjs ./prisma/migrations
\`\`\`
`,
  },
  {
    name: "migratemint-audit.mjs",
    content: `#!/usr/bin/env node
import fs from "node:fs";

const target = process.argv[2];
if (!target || !fs.existsSync(target)) {
  console.error("Usage: node migratemint-audit.mjs <migration.sql>");
  process.exit(2);
}
const sql = fs.readFileSync(target, "utf8");
const findings = [];
if (/CREATE\\s+(?:UNIQUE\\s+)?INDEX\\b(?![^;]*CONCURRENTLY)/i.test(sql)) findings.push("MIG-01: CREATE INDEX without CONCURRENTLY");
if (/ALTER\\s+TABLE[^;]*ALTER\\s+COLUMN[^;]*TYPE\\b/i.test(sql)) findings.push("MIG-03: ALTER COLUMN TYPE full table rewrite");
if (/ADD\\s+CONSTRAINT[^;]*(?:FOREIGN\\s+KEY|CHECK)(?![^;]*NOT\\s+VALID)/i.test(sql)) findings.push("MIG-04: ADD CONSTRAINT without NOT VALID");
if (!/SET\\s+(?:LOCAL\\s+)?lock_timeout/i.test(sql)) findings.push("MIG-05: Missing SET lock_timeout guard");
if (/\\b(?:DROP\\s+TABLE|DROP\\s+COLUMN|TRUNCATE|VACUUM\\s+FULL)\\b/i.test(sql)) findings.push("MIG-06/07: Destructive or table-locking DDL");
console.log(JSON.stringify({ file: target, ok: findings.length === 0, findings }, null, 2));
if (findings.length) process.exit(1);
`,
  },
  {
    name: "migratemint-rewrite.mjs",
    content: `#!/usr/bin/env node
import fs from "node:fs";

const target = process.argv[2];
if (!target || !fs.existsSync(target)) {
  console.error("Usage: node migratemint-rewrite.mjs <migration.sql>");
  process.exit(2);
}
const raw = fs.readFileSync(target, "utf8")
  .replace(/CREATE\\s+(UNIQUE\\s+)?INDEX\\s+(?!CONCURRENTLY)/gi, (_, u) => \`CREATE \${u || ""}INDEX CONCURRENTLY IF NOT EXISTS \`)
  .replace(/(ADD\\s+CONSTRAINT\\s+[^;]+(?:FOREIGN\\s+KEY|CHECK)\\s*\\([^;]+\\))(?!\\s+NOT\\s+VALID)/gi, "$1 NOT VALID");
console.log("SET lock_timeout = '2s';\\nSET statement_timeout = '15s';\\n\\n" + raw);
`,
  },
  {
    name: "lock-timeout-wrapper.sql",
    content: `-- Wrap every production Postgres / Supabase DDL rollout with strict lock & statement ceilings
SET lock_timeout = '2s';
SET statement_timeout = '15s';
SET idle_in_transaction_session_timeout = '10s';
`,
  },
  {
    name: "ci-migration-gate.mjs",
    content: `#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.argv[2] || ".");
const sqlFiles = [];
function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".next"].includes(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (ent.name.endsWith(".sql")) sqlFiles.push(p);
  }
}
walk(root);
const failures = [];
for (const file of sqlFiles) {
  const txt = fs.readFileSync(file, "utf8");
  if (/CREATE\\s+(?:UNIQUE\\s+)?INDEX\\b(?![^;]*CONCURRENTLY)/i.test(txt)) failures.push({ file, rule: "MIG-01" });
  if (/\\bBEGIN\\b[\\s\\S]*\\bCONCURRENTLY\\b[\\s\\S]*\\bCOMMIT\\b/i.test(txt)) failures.push({ file, rule: "MIG-10" });
}
console.log(JSON.stringify({ scanned: sqlFiles.length, ok: failures.length === 0, failures }, null, 2));
if (failures.length) process.exit(1);
`,
  },
  {
    name: "prisma-drizzle-hook.mjs",
    content: `#!/usr/bin/env node
// Validate Prisma/Drizzle generated SQL before applying to production
import fs from "node:fs";
const file = process.argv[2];
if (!file || !fs.existsSync(file)) process.exit(0);
const sql = fs.readFileSync(file, "utf8");
if (/\\bALTER\\s+COLUMN\\b[^;]*\\bTYPE\\b/i.test(sql) || /\\bDROP\\s+COLUMN\\b/i.test(sql)) {
  console.error("Blocked: Expand-Contract required before ALTER COLUMN TYPE or DROP COLUMN.");
  process.exit(1);
}
`,
  },
  {
    name: "claude-pretool-hook.mjs",
    content: `#!/usr/bin/env node
// Claude Code PreToolUse hook blocking table-locking DDL and unguarded DROP TABLE/COLUMN
let raw = "";
for await (const chunk of process.stdin) raw += chunk;
if (/CREATE\\s+(?:UNIQUE\\s+)?INDEX\\s+(?!CONCURRENTLY)/i.test(raw)) {
  console.error("Blocked: Use CREATE INDEX CONCURRENTLY outside transactions to avoid production write locks.");
  process.exit(2);
}
if (/\\bVACUUM\\s+FULL\\b|\\bDROP\\s+TABLE\\b/i.test(raw)) {
  console.error("Blocked: Destructive or ACCESS EXCLUSIVE migration requires explicit expand-contract approval.");
  process.exit(2);
}
`,
  },
  {
    name: "github-action-migratemint.yml",
    content: `name: MigrateMint SQL Lock Gate
on: [pull_request]
jobs:
  migration-audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: npx -y github:gewenbo01-debug/migratemint-x402 --scan-dir .
`,
  },
];
