import { PRICING } from "./config.js";

export const SAMPLE_BLOCKING_DDL_SQL = `-- Prisma / Supabase production deployment migration (UNSAFE)
CREATE INDEX idx_orders_tenant_created ON public.orders (tenant_id, created_at DESC);

ALTER TABLE public.orders
  ADD COLUMN risk_score INTEGER NOT NULL DEFAULT (floor(random() * 100)::int);

ALTER TABLE public.orders
  ALTER COLUMN total_cents TYPE BIGINT;

ALTER TABLE public.orders
  ADD CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES public.customers(id);

ALTER TABLE public.orders
  ALTER COLUMN currency SET NOT NULL;
`;

export const SAMPLE_DRIZZLE_BACKFILL_SQL = `-- Drizzle backfill + premature contract migration (UNSAFE)
UPDATE public.subscriptions SET billing_tier = 'pro' WHERE plan_code = 'pro_v2';
ALTER TABLE public.subscriptions DROP COLUMN legacy_plan_name;
DROP INDEX idx_subscriptions_legacy;
VACUUM FULL public.subscriptions;
`;

export const SAMPLE_TX_CONCURRENT_TRAP_SQL = `-- Hand-edited migration wrapped in explicit transaction (CRASHES AT RUNTIME)
BEGIN;
SET lock_timeout = '2s';
CREATE INDEX CONCURRENTLY idx_events_org_ts ON public.events (org_id, occurred_at DESC);
COMMIT;
`;

export const SAMPLE_SAFE_EXPAND_SQL = `-- Safe Phase 1 Expand migration
SET lock_timeout = '2s';
SET statement_timeout = '15s';

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS risk_score INTEGER;
ALTER TABLE public.orders ADD CONSTRAINT chk_orders_currency_not_null CHECK (currency IS NOT NULL) NOT VALID;
ALTER TABLE public.orders ADD CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES public.customers(id) NOT VALID;
`;

const RULE_DEFS = {
  "MIG-01": {
    severity: "HIGH",
    weight: 22,
    lockMode: "SHARE (blocks INSERT/UPDATE/DELETE)",
    title: "CREATE INDEX without CONCURRENTLY blocks production writes",
  },
  "MIG-02": {
    severity: "HIGH",
    weight: 22,
    lockMode: "ACCESS EXCLUSIVE (full table rewrite)",
    title: "ADD COLUMN NOT NULL without safe default or with volatile expression",
  },
  "MIG-03": {
    severity: "HIGH",
    weight: 24,
    lockMode: "ACCESS EXCLUSIVE (full table & index rewrite)",
    title: "ALTER COLUMN TYPE forces blocking heap rewrite",
  },
  "MIG-04": {
    severity: "HIGH",
    weight: 20,
    lockMode: "SHARE ROW EXCLUSIVE / ACCESS EXCLUSIVE",
    title: "ADD CONSTRAINT (FOREIGN KEY / CHECK) without NOT VALID scans full table",
  },
  "MIG-05": {
    severity: "HIGH",
    weight: 16,
    lockMode: "Lock-queue pileup across connection pool",
    title: "Missing SET lock_timeout / SET statement_timeout guard before DDL",
  },
  "MIG-06": {
    severity: "HIGH",
    weight: 24,
    lockMode: "ACCESS EXCLUSIVE + breaks live app pods",
    title: "Destructive DROP TABLE / DROP COLUMN / TRUNCATE without expand-contract",
  },
  "MIG-07": {
    severity: "HIGH",
    weight: 24,
    lockMode: "ACCESS EXCLUSIVE (full table compaction rewrite)",
    title: "VACUUM FULL or CLUSTER inside migration freezes all table access",
  },
  "MIG-08": {
    severity: "MEDIUM",
    weight: 12,
    lockMode: "Long-lived row locks + WAL & replication lag",
    title: "Unbounded UPDATE / DELETE backfill without batch LIMIT or keyset range",
  },
  "MIG-09": {
    severity: "MEDIUM",
    weight: 12,
    lockMode: "ACCESS EXCLUSIVE full scan on Postgres",
    title: "Direct SET NOT NULL without preceding NOT VALID check constraint",
  },
  "MIG-10": {
    severity: "HIGH",
    weight: 20,
    lockMode: "Runtime crash / SHARE lock on DROP INDEX",
    title: "CONCURRENTLY inside transaction block or DROP INDEX without CONCURRENTLY",
  },
};

function stripSqlComments(sql) {
  return String(sql || "")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--[^\n]*/g, " ");
}

function splitStatements(sql) {
  const cleaned = stripSqlComments(sql);
  return cleaned
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}

function extractTableName(stmt, fallback = "public.target_table") {
  const patterns = [
    /\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?([a-zA-Z0-9_."]+)/i,
    /\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?[a-zA-Z0-9_."]+\s+ON\s+(?:ONLY\s+)?([a-zA-Z0-9_."]+)/i,
    /\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?([a-zA-Z0-9_."]+)/i,
    /\bTRUNCATE\s+(?:TABLE\s+)?([a-zA-Z0-9_."]+)/i,
    /\bVACUUM\s+FULL\s+([a-zA-Z0-9_."]+)/i,
    /\bCLUSTER\s+([a-zA-Z0-9_."]+)/i,
    /\bUPDATE\s+([a-zA-Z0-9_."]+)/i,
    /\bDELETE\s+FROM\s+([a-zA-Z0-9_."]+)/i,
  ];
  for (const re of patterns) {
    const m = stmt.match(re);
    if (m && m[1]) return m[1];
  }
  return fallback;
}

export function validateMigrationInput(body = {}) {
  const sqlText = typeof body.sqlText === "string" ? body.sqlText.trim() : "";
  if (!sqlText) {
    return { ok: false, error: "Provide non-empty sqlText (Postgres/Prisma/Drizzle migration SQL)." };
  }
  if (sqlText.length > 262144) {
    return { ok: false, error: "sqlText exceeds 256 KB limit." };
  }
  return { ok: true };
}

export function auditSqlMigration({ sqlText = "", dialect = "postgres", environment = "production", allowDestructive = false } = {}) {
  const raw = String(sqlText || "");
  const stmts = splitStatements(raw);
  const findings = [];
  const added = new Set();

  function addFinding(ruleId, statement, remediation) {
    const def = RULE_DEFS[ruleId];
    const key = `${ruleId}:${statement.slice(0, 80)}`;
    if (added.has(key)) return;
    added.add(key);
    findings.push({
      ruleId,
      severity: def.severity,
      title: def.title,
      lockMode: def.lockMode,
      statement: statement.slice(0, 220),
      remediation,
    });
  }

  const hasLockTimeout = /\bSET\s+(?:LOCAL\s+)?lock_timeout\b/i.test(raw);
  const hasStmtTimeout = /\bSET\s+(?:LOCAL\s+)?statement_timeout\b/i.test(raw);
  const hasExplicitTx = /\bBEGIN\b/i.test(raw) && /\bCOMMIT\b/i.test(raw);
  const hasDdl = stmts.some((s) => /\b(?:ALTER|CREATE|DROP|TRUNCATE|VACUUM|CLUSTER)\b/i.test(s));

  if (hasDdl && (!hasLockTimeout || !hasStmtTimeout)) {
    addFinding(
      "MIG-05",
      stmts.find((s) => /\b(?:ALTER|CREATE|DROP|TRUNCATE)\b/i.test(s)) || raw.slice(0, 120),
      "Prepend `SET lock_timeout = '2s'; SET statement_timeout = '15s';` so blocked DDL aborts cleanly instead of stalling your entire connection pool."
    );
  }

  for (const stmt of stmts) {
    const table = extractTableName(stmt);

    // MIG-01: CREATE INDEX without CONCURRENTLY
    if (/^\s*CREATE\s+(?:UNIQUE\s+)?INDEX\b/i.test(stmt) && !/\bCONCURRENTLY\b/i.test(stmt)) {
      addFinding(
        "MIG-01",
        stmt,
        `Rewrite as \`CREATE INDEX CONCURRENTLY IF NOT EXISTS ... ON ${table} ...\` outside a transaction block.`
      );
    }

    // MIG-10a: CONCURRENTLY inside explicit BEGIN..COMMIT
    if (hasExplicitTx && /\b(?:CREATE|DROP)\s+(?:UNIQUE\s+)?INDEX\s+CONCURRENTLY\b/i.test(stmt)) {
      addFinding(
        "MIG-10",
        stmt,
        "Remove BEGIN/COMMIT around CONCURRENTLY index DDL; Postgres rejects `CREATE/DROP INDEX CONCURRENTLY` inside a transaction block."
      );
    }

    // MIG-10b: DROP INDEX without CONCURRENTLY
    if (/^\s*DROP\s+INDEX\b/i.test(stmt) && !/\bCONCURRENTLY\b/i.test(stmt)) {
      addFinding(
        "MIG-10",
        stmt,
        "Use `DROP INDEX CONCURRENTLY IF EXISTS ...;` outside a transaction block to avoid holding ACCESS EXCLUSIVE."
      );
    }

    // MIG-02: ADD COLUMN NOT NULL without DEFAULT or with volatile DEFAULT
    if (
      /\bALTER\s+TABLE\b/i.test(stmt) &&
      !/\bADD\s+CONSTRAINT\b/i.test(stmt) &&
      /\bADD\s+(?:COLUMN\s+)?/i.test(stmt)
    ) {
      const hasNotNull = /\bNOT\s+NULL\b/i.test(stmt);
      const hasDefault = /\bDEFAULT\b/i.test(stmt);
      const volatileDefault = /\bDEFAULT\s*\(?\s*(?:random|clock_timestamp|timeofday|txid_current|pg_current_xact_id)\s*\(/i.test(stmt) ||
        (/\bDEFAULT\b[\s\S]{0,80}\b(?:random|clock_timestamp)\s*\(/i.test(stmt));
      if ((hasNotNull && !hasDefault) || volatileDefault) {
        addFinding(
          "MIG-02",
          stmt,
          `Split into Expand-Contract: 1) \`ALTER TABLE ${table} ADD COLUMN ...\` (nullable), 2) batched backfill, 3) \`CHECK (... IS NOT NULL) NOT VALID\` + \`VALIDATE CONSTRAINT\`.`
        );
      }
    }

    // MIG-03: ALTER COLUMN TYPE
    if (/\bALTER\s+COLUMN\b[\s\S]*\bTYPE\b/i.test(stmt)) {
      addFinding(
        "MIG-03",
        stmt,
        `Avoid \`ALTER COLUMN ... TYPE\` table rewrite on ${table}: add a shadow column, dual-write + batch backfill, swap via view/rename, then drop old column in a later deploy.`
      );
    }

    // MIG-04: ADD CONSTRAINT without NOT VALID
    if (
      /\bADD\s+CONSTRAINT\b/i.test(stmt) &&
      /\b(?:FOREIGN\s+KEY|CHECK)\b/i.test(stmt) &&
      !/\bNOT\s+VALID\b/i.test(stmt)
    ) {
      addFinding(
        "MIG-04",
        stmt,
        `Append \`NOT VALID\` to \`ADD CONSTRAINT\` on ${table}, then run \`ALTER TABLE ${table} VALIDATE CONSTRAINT ...\` in a separate low-lock phase.`
      );
    }

    // MIG-06: Destructive DROP TABLE / DROP COLUMN / TRUNCATE
    if (
      !allowDestructive &&
      (/\bDROP\s+TABLE\b/i.test(stmt) || /\bDROP\s+COLUMN\b/i.test(stmt) || /^\s*TRUNCATE\b/i.test(stmt))
    ) {
      addFinding(
        "MIG-06",
        stmt,
        `Defer destructive DROP/TRUNCATE on ${table} to a post-deploy Contract migration after all old app pods stop referencing the column/table.`
      );
    }

    // MIG-07: VACUUM FULL / CLUSTER
    if (/^\s*(?:VACUUM\s+FULL|CLUSTER)\b/i.test(stmt)) {
      addFinding(
        "MIG-07",
        stmt,
        `Remove \`VACUUM FULL / CLUSTER\` from deploy migrations; use \`pg_repack\` or regular \`VACUUM (ANALYZE)\` instead.`
      );
    }

    // MIG-08: Unbounded UPDATE/DELETE backfill
    if (/^\s*(?:UPDATE|DELETE\s+FROM)\b/i.test(stmt)) {
      const hasLimitOrRange = /\b(?:LIMIT\s+\d+|BETWEEN\b|ctid\s*=|ANY\s*\()/i.test(stmt);
      if (!hasLimitOrRange) {
        addFinding(
          "MIG-08",
          stmt,
          `Chunk the DML backfill on ${table} into 1,000-row keyset batches (\`WHERE id > $cursor ORDER BY id LIMIT 1000\`) to avoid WAL spikes and replica lag.`
        );
      }
    }

    // MIG-09: Direct SET NOT NULL
    if (/\bALTER\s+COLUMN\b[\s\S]*\bSET\s+NOT\s+NULL\b/i.test(stmt)) {
      addFinding(
        "MIG-09",
        stmt,
        `Before \`SET NOT NULL\` on ${table}, add \`CHECK (col IS NOT NULL) NOT VALID\` and \`VALIDATE CONSTRAINT\` so Postgres skips the blocking full scan.`
      );
    }
  }

  let penalty = 0;
  for (const f of findings) {
    penalty += RULE_DEFS[f.ruleId]?.weight || 10;
  }
  const safetyScore = Math.max(0, Math.min(100, 100 - penalty));
  const hasHigh = findings.some((f) => f.severity === "HIGH");
  const verdict = hasHigh ? "BLOCK" : findings.length > 0 ? "WARN" : "PASS";

  return {
    ok: true,
    dialect,
    environment,
    verdict,
    safetyScore,
    statementsAnalyzed: stmts.length,
    findingsCount: findings.length,
    hasLockTimeoutGuard: hasLockTimeout,
    hasStatementTimeoutGuard: hasStmtTimeout,
    findings,
  };
}

export function synthesizeSafeRollout({ sqlText = "", dialect = "postgres" } = {}) {
  const audit = auditSqlMigration({ sqlText, dialect });
  const stmts = splitStatements(sqlText);

  const phase1Expand = [
    "-- Phase 1: Expand (Lock-timeout guarded metadata & NOT VALID constraints)",
    "SET lock_timeout = '2s';",
    "SET statement_timeout = '15s';",
  ];
  const phase1Autocommit = ["-- Phase 1B: Concurrent Indexes (Run OUTSIDE BEGIN/COMMIT transaction block)"];
  const phase2Backfill = ["-- Phase 2: Batched Backfill (1,000 rows per transaction to avoid WAL/replica lag)"];
  const phase3Contract = [
    "-- Phase 3: Validate & Contract (Run only after app pods dual-write and drain)",
    "SET lock_timeout = '2s';",
    "SET statement_timeout = '30s';",
  ];
  const rollbackSql = ["-- Rollback Plan (Safe metadata reversal)"];

  for (const stmt of stmts) {
    const table = extractTableName(stmt);

    if (/^\s*SET\s+(?:lock_timeout|statement_timeout)\b/i.test(stmt) || /^\s*(?:BEGIN|COMMIT)\s*$/i.test(stmt)) {
      continue;
    }

    if (/^\s*CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(stmt)) {
      const concurrent = /\bCONCURRENTLY\b/i.test(stmt)
        ? stmt
        : stmt.replace(/CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?/i, (_, u) =>
            `CREATE ${u ? "UNIQUE " : ""}INDEX CONCURRENTLY IF NOT EXISTS `
          );
      phase1Autocommit.push(`${concurrent};`);
      const idxMatch = stmt.match(/INDEX\s+(?:CONCURRENTLY\s+)?(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_."]+)/i);
      if (idxMatch) rollbackSql.push(`DROP INDEX CONCURRENTLY IF EXISTS ${idxMatch[1]};`);
      continue;
    }

    if (/^\s*DROP\s+INDEX\b/i.test(stmt)) {
      const concurrentDrop = /\bCONCURRENTLY\b/i.test(stmt)
        ? stmt
        : stmt.replace(/DROP\s+INDEX\s+(?:IF\s+EXISTS\s+)?/i, "DROP INDEX CONCURRENTLY IF EXISTS ");
      phase3Contract.push(`${concurrentDrop};`);
      continue;
    }

    if (/\bALTER\s+TABLE\b/i.test(stmt) && /\bADD\s+(?:COLUMN\s+)?/i.test(stmt)) {
      const colMatch = stmt.match(/\bADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?([a-zA-Z0-9_"]+)\s+([a-zA-Z0-9_(), ]+?)(?:\s+NOT\s+NULL|\s+DEFAULT|\s*$)/i);
      const col = colMatch ? colMatch[1] : "new_col";
      const colType = colMatch ? colMatch[2].trim() : "TEXT";
      phase1Expand.push(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${col} ${colType};`);
      if (/\bNOT\s+NULL\b/i.test(stmt)) {
        const chkName = `chk_${table.replace(/[^a-z0-9_]/gi, "_")}_${col.replace(/"/g, "")}_nn`.slice(0, 60);
        phase3Contract.push(`ALTER TABLE ${table} ADD CONSTRAINT ${chkName} CHECK (${col} IS NOT NULL) NOT VALID;`);
        phase3Contract.push(`ALTER TABLE ${table} VALIDATE CONSTRAINT ${chkName};`);
        phase3Contract.push(`ALTER TABLE ${table} ALTER COLUMN ${col} SET NOT NULL;`);
        phase3Contract.push(`ALTER TABLE ${table} DROP CONSTRAINT IF EXISTS ${chkName};`);
      }
      phase2Backfill.push(
        `-- Batch update ${table}.${col} in chunks of 1,000 rows:\nUPDATE ${table} SET ${col} = COALESCE(${col}, /* default_value */ NULL)\nWHERE id IN (SELECT id FROM ${table} WHERE ${col} IS NULL ORDER BY id LIMIT 1000);`
      );
      rollbackSql.push(`ALTER TABLE ${table} DROP COLUMN IF EXISTS ${col};`);
      continue;
    }

    if (/\bALTER\s+COLUMN\b[\s\S]*\bTYPE\b/i.test(stmt)) {
      const m = stmt.match(/ALTER\s+COLUMN\s+([a-zA-Z0-9_"]+)\s+(?:SET\s+DATA\s+)?TYPE\s+([a-zA-Z0-9_(), ]+)/i);
      const col = m ? m[1] : "target_col";
      const nextType = m ? m[2].trim() : "BIGINT";
      const shadow = `${col.replace(/"/g, "")}_v2`;
      phase1Expand.push(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${shadow} ${nextType};`);
      phase2Backfill.push(
        `UPDATE ${table} SET ${shadow} = ${col}::${nextType}\nWHERE id IN (SELECT id FROM ${table} WHERE ${shadow} IS NULL AND ${col} IS NOT NULL ORDER BY id LIMIT 1000);`
      );
      phase3Contract.push(`-- After dual-write verification, swap ${col} and ${shadow} inside short lock_timeout:\n-- ALTER TABLE ${table} RENAME COLUMN ${col} TO ${col}_legacy;\n-- ALTER TABLE ${table} RENAME COLUMN ${shadow} TO ${col};`);
      rollbackSql.push(`ALTER TABLE ${table} DROP COLUMN IF EXISTS ${shadow};`);
      continue;
    }

    if (/\bADD\s+CONSTRAINT\b/i.test(stmt) && /\b(?:FOREIGN\s+KEY|CHECK)\b/i.test(stmt)) {
      const withNotValid = /\bNOT\s+VALID\b/i.test(stmt) ? stmt : `${stmt} NOT VALID`;
      phase1Expand.push(`${withNotValid};`);
      const cMatch = stmt.match(/ADD\s+CONSTRAINT\s+([a-zA-Z0-9_"]+)/i);
      if (cMatch) {
        phase3Contract.push(`ALTER TABLE ${table} VALIDATE CONSTRAINT ${cMatch[1]};`);
        rollbackSql.push(`ALTER TABLE ${table} DROP CONSTRAINT IF EXISTS ${cMatch[1]};`);
      }
      continue;
    }

    if (/\bALTER\s+COLUMN\b[\s\S]*\bSET\s+NOT\s+NULL\b/i.test(stmt)) {
      const m = stmt.match(/ALTER\s+COLUMN\s+([a-zA-Z0-9_"]+)\s+SET\s+NOT\s+NULL/i);
      const col = m ? m[1] : "col";
      const chkName = `chk_${table.replace(/[^a-z0-9_]/gi, "_")}_${col.replace(/"/g, "")}_nn`.slice(0, 60);
      phase1Expand.push(`ALTER TABLE ${table} ADD CONSTRAINT ${chkName} CHECK (${col} IS NOT NULL) NOT VALID;`);
      phase3Contract.push(`ALTER TABLE ${table} VALIDATE CONSTRAINT ${chkName};`);
      phase3Contract.push(`ALTER TABLE ${table} ALTER COLUMN ${col} SET NOT NULL;`);
      phase3Contract.push(`ALTER TABLE ${table} DROP CONSTRAINT IF EXISTS ${chkName};`);
      continue;
    }

    if (/\bDROP\s+(?:TABLE|COLUMN)\b|^\s*TRUNCATE\b/i.test(stmt)) {
      phase3Contract.push(`-- Deferred contract step (run only after zero live readers/writers):\n${stmt};`);
      continue;
    }

    if (/^\s*(?:UPDATE|DELETE\s+FROM)\b/i.test(stmt)) {
      phase2Backfill.push(`-- Wrapped in 1,000-row chunked loop:\n-- DO $$ BEGIN LOOP ... LIMIT 1000; EXIT WHEN NOT FOUND; COMMIT; END LOOP; END $$; \n${stmt};`);
      continue;
    }

    if (/^\s*(?:VACUUM\s+FULL|CLUSTER)\b/i.test(stmt)) {
      phase3Contract.push(`-- Replaced blocking VACUUM FULL/CLUSTER with online maintenance:\nVACUUM (ANALYZE) ${table};`);
      continue;
    }

    phase1Expand.push(`${stmt};`);
  }

  return {
    ok: true,
    originalVerdict: audit.verdict,
    originalSafetyScore: audit.safetyScore,
    findingsBlocked: audit.findingsCount,
    phases: {
      phase1ExpandSql: phase1Expand.join("\n"),
      phase1ConcurrentIndexSql: phase1Autocommit.length > 1 ? phase1Autocommit.join("\n") : "-- No concurrent indexes required",
      phase2BackfillSql: phase2Backfill.length > 1 ? phase2Backfill.join("\n\n") : "-- No data backfill required",
      phase3ContractSql: phase3Contract.length > 3 ? phase3Contract.join("\n") : "-- No deferred contract steps required",
      rollbackSql: rollbackSql.length > 1 ? rollbackSql.join("\n") : "-- No destructive artifacts created",
    },
  };
}

export function calculateMigrationTco({
  developers = 5,
  monthlySaasPerSeatUsd = 29,
  deploymentsPerMonth = 40,
  estimatedOutageCostUsd = 1500,
} = {}) {
  const devs = Math.max(1, Number(developers || 5));
  const seatUsd = Math.max(0, Number(monthlySaasPerSeatUsd || 29));
  const deploys = Math.max(1, Number(deploymentsPerMonth || 40));
  const outageUsd = Math.max(0, Number(estimatedOutageCostUsd || 1500));

  const annualSaasTaxUsd = Math.round(devs * seatUsd * 12);
  const preventedOutagesPerYear = Math.max(1, Math.round((deploys * 12) / 180));
  const annualDowntimeSavedUsd = preventedOutagesPerYear * outageUsd;
  const selfHostedOneTimeUsd = PRICING.kitUsd;
  const apiAnnualCostUsd = Number((deploys * 12 * PRICING.auditUsd).toFixed(2));
  const netFirstYearSavingsUsd = Math.max(0, annualSaasTaxUsd + annualDowntimeSavedUsd - selfHostedOneTimeUsd);

  return {
    ok: true,
    inputs: {
      developers: devs,
      monthlySaasPerSeatUsd: seatUsd,
      deploymentsPerMonth: deploys,
      estimatedOutageCostUsd: outageUsd,
    },
    annualSaasTaxUsd,
    preventedOutagesPerYear,
    annualDowntimeSavedUsd,
    migrateMintKitOneTimeUsd: selfHostedOneTimeUsd,
    migrateMintX402AnnualPayPerUseUsd: apiAnnualCostUsd,
    netFirstYearSavingsUsd,
    recommendation:
      annualSaasTaxUsd >= 19
        ? "Switch CI migration checks to MigrateMint $19 MIT Kit (or $0.002/call x402) and reclaim 100% of recurring Atlas/Bytebase seat tax."
        : "Use pay-per-call x402 ($0.002/audit) for ultra-low-volume repositories.",
  };
}

export function generateMigrationFixtures() {
  return {
    ok: true,
    fixtures: [
      {
        id: "prisma_blocking_ddl",
        description: "Prisma/Supabase migration mixing non-concurrent index, volatile NOT NULL default, ALTER TYPE, and unguarded FK",
        sqlText: SAMPLE_BLOCKING_DDL_SQL,
        expectedVerdict: "BLOCK",
      },
      {
        id: "drizzle_backfill_drop",
        description: "Drizzle unbounded UPDATE backfill + DROP COLUMN + DROP INDEX + VACUUM FULL",
        sqlText: SAMPLE_DRIZZLE_BACKFILL_SQL,
        expectedVerdict: "BLOCK",
      },
      {
        id: "tx_concurrent_trap",
        description: "CREATE INDEX CONCURRENTLY wrapped inside BEGIN/COMMIT transaction block",
        sqlText: SAMPLE_TX_CONCURRENT_TRAP_SQL,
        expectedVerdict: "BLOCK",
      },
      {
        id: "safe_expand_migration",
        description: "Safe Expand migration with lock_timeout, statement_timeout, nullable column, and NOT VALID constraints",
        sqlText: SAMPLE_SAFE_EXPAND_SQL,
        expectedVerdict: "PASS",
      },
    ],
  };
}

export function getSampleAudit(scenario = "prisma_blocking_ddl") {
  const map = {
    prisma_blocking_ddl: SAMPLE_BLOCKING_DDL_SQL,
    drizzle_backfill_drop: SAMPLE_DRIZZLE_BACKFILL_SQL,
    tx_concurrent_trap: SAMPLE_TX_CONCURRENT_TRAP_SQL,
    safe_expand_migration: SAMPLE_SAFE_EXPAND_SQL,
  };
  const sqlText = map[scenario] || SAMPLE_BLOCKING_DDL_SQL;
  return {
    scenario,
    ...auditSqlMigration({ sqlText, dialect: "postgres", environment: "production" }),
  };
}

export function getSampleRewrite(scenario = "prisma_blocking_ddl") {
  const map = {
    prisma_blocking_ddl: SAMPLE_BLOCKING_DDL_SQL,
    drizzle_backfill_drop: SAMPLE_DRIZZLE_BACKFILL_SQL,
    tx_concurrent_trap: SAMPLE_TX_CONCURRENT_TRAP_SQL,
    safe_expand_migration: SAMPLE_SAFE_EXPAND_SQL,
  };
  const sqlText = map[scenario] || SAMPLE_BLOCKING_DDL_SQL;
  return {
    scenario,
    ...synthesizeSafeRollout({ sqlText, dialect: "postgres" }),
  };
}
