export const PORT = Number(process.env.PORT || 3000);
export const SERVICE_ID = "io.github.gewenbo01-debug/migratemint-x402";
export const SERVICE_NAME = "MigrateMint x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://migratemint.psyverse.fun";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/migratemint-x402";
export const GLAMA_CONNECTOR_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/migratemint-x402";
export const GLAMA_BADGE_URL = "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/migratemint-x402/badges/score.svg";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payapi.network";

export const MIGRATEMINT_SIGNING_SECRET =
  process.env.MIGRATEMINT_SIGNING_SECRET || "migratemint-x402-v1-hmac-signing-key-gewenbo";

export const PRICING = {
  auditUsd: 0.002,
  auditAtomic: "2000",
  rewriteUsd: 0.003,
  rewriteAtomic: "3000",
  tcoUsd: 0.002,
  tcoAtomic: "2000",
  fixturesUsd: 0.002,
  fixturesAtomic: "2000",
  kitUsd: 19,
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    id: "base",
    chainId: 8453,
    name: "Base Mainnet",
    rpc: process.env.BASE_RPC_URL || "https://base-rpc.publicnode.com",
    tokens: { USDC: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" },
    decimals: 6,
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    id: "arbitrum",
    chainId: 42161,
    name: "Arbitrum One",
    rpc: process.env.ARBITRUM_RPC_URL || "https://arbitrum-one-rpc.publicnode.com",
    tokens: {
      USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
      USDT: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9",
    },
    decimals: 6,
    explorer: "https://arbiscan.io/tx/",
  },
  polygon: {
    id: "polygon",
    chainId: 137,
    name: "Polygon PoS",
    rpc: process.env.POLYGON_RPC_URL || "https://polygon-bor-rpc.publicnode.com",
    tokens: {
      USDC: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359",
      USDT: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
    },
    decimals: 6,
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    id: "ethereum",
    chainId: 1,
    name: "Ethereum Mainnet",
    rpc: process.env.ETH_RPC_URL || "https://ethereum-rpc.publicnode.com",
    tokens: {
      USDC: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48",
      USDT: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
    },
    decimals: 6,
    explorer: "https://etherscan.io/tx/",
  },
  optimism: {
    id: "optimism",
    chainId: 10,
    name: "Optimism",
    rpc: process.env.OPTIMISM_RPC_URL || "https://mainnet.optimism.io",
    tokens: {
      USDC: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85",
      USDT: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58",
    },
    decimals: 6,
    explorer: "https://optimistic.etherscan.io/tx/",
  },
};

export const SAMPLE_SCENARIOS = [
  { mode: "audit", scenario: "prisma_blocking_ddl", label: "Prisma / Supabase Table-Locking DDL Batch (BLOCK)" },
  { mode: "rewrite", scenario: "prisma_blocking_ddl", label: "Synthesize 3-Phase Expand-Contract Rollout SQL" },
  { mode: "audit", scenario: "drizzle_backfill_drop", label: "Drizzle Unbounded Backfill + Single-Step DROP COLUMN (BLOCK)" },
  { mode: "audit", scenario: "tx_concurrent_trap", label: "BEGIN Transaction + CREATE INDEX CONCURRENTLY Trap (BLOCK)" },
  { mode: "audit", scenario: "safe_expand_migration", label: "Safe Expand Migration with lock_timeout + NOT VALID (PASS)" },
  { mode: "tco", scenario: "migration_tco_roi", label: "Atlas Pro ($99/mo) & Bytebase ($99/mo) TCO Savings Math" },
];

export const MIGRATEMINT_GUIDES = [
  {
    slug: "zero-downtime-postgres-migrations-vs-bytebase-atlas",
    title: "MigrateMint vs Bytebase & Atlas Pro ($99/mo): Zero-Downtime Postgres DDL Gate",
    description:
      "Compare $99/mo database CI SaaS platforms with deterministic 5ms offline SQL lock auditing and 3-phase expand-contract rewriting.",
    summary:
      "Enterprise schema governance platforms charge $99+/month per workspace and demand cloud agent runners. MigrateMint inspects raw Postgres, Prisma, and Drizzle SQL locally in 5ms and emits lock-safe expand-contract phases at zero monthly subscription cost.",
    competitor: "Bytebase Enterprise ($99/mo) / Atlas Pro ($9-$99/seat/mo)",
    competitorRule:
      "Choose Bytebase or Atlas Pro if your compliance team mandates multi-cluster GUI approval workflows, SSO audit trails, and centralized schema drift dashboards; choose MigrateMint whenever engineers want sub-5ms CI lock detection, automatic 3-phase SQL rewriting, and AI-agent MCP checks without recurring SaaS seats.",
    pitfalls: [
      "Shipping CREATE INDEX without CONCURRENTLY on busy tables stalls every INSERT, UPDATE, and DELETE until the full scan finishes.",
      "Omitting SET lock_timeout lets a queued ALTER TABLE block subsequent SELECT traffic across the entire connection pool.",
      "Paying $99+/month for heavy schema governance suites when your team only needs deterministic PR lock checks in GitHub Actions.",
    ],
    rows: [
      ["Recurring Seat Tax", "$0/mo self-hosted ($19 MIT kit or $0.002/call)", "$99+/mo workspace or per-committer seat licensing"],
      ["Database Credentials", "None — parses migration .sql files completely offline", "Requires staging/prod shadow DB or cloud agent"],
      ["Expand-Contract Rewrite", "Emits Phase 1 Expand, Phase 2 Batch Backfill, Phase 3 Validate", "Flags lint warnings requiring manual SQL splitting"],
      ["AI Coding Agent Guard", "Native Streamable HTTP /mcp + stdio + exit codes", "Web approval portal + proprietary CLI token"],
    ],
    faqs: [
      {
        q: "Does MigrateMint connect to my production Postgres or Supabase instance?",
        a: "No. MigrateMint parses migration SQL scripts statically in memory with zero database sockets or credentials required.",
      },
      {
        q: "Why does missing lock_timeout cause complete site outages?",
        a: "Even a fast ALTER TABLE waits behind any long analytics query while holding a pending ACCESS EXCLUSIVE request, causing every new SELECT to queue behind it.",
      },
      {
        q: "Can MigrateMint rewrite unsafe Prisma or Drizzle SQL automatically?",
        a: "Yes. The rewrite endpoint splits locking statements into lock-timeout-guarded Phase 1, batched Phase 2 backfills, and Phase 3 validation.",
      },
      {
        q: "When should a team keep Bytebase or Atlas Pro instead?",
        a: "Keep Bytebase or Atlas Pro if SOC2 auditors require GUI multi-approver sign-offs across dozens of regulated database environments.",
      },
      {
        q: "What does the $19 MigrateMint Migration Kit include?",
        a: "It unlocks 8 MIT-licensed Node.js, SQL, GitHub Actions, and Claude PreToolUse modules permanently with zero recurring fees.",
      },
    ],
  },
  {
    slug: "prisma-drizzle-lock-timeout-not-valid-constraints",
    title: "Prisma & Drizzle Safe Foreign Keys: Why NOT VALID Prevents Table Locks",
    description:
      "Stop Prisma and Drizzle ADD CONSTRAINT FOREIGN KEY or CHECK migrations from freezing production traffic on multi-million-row tables.",
    summary:
      "Generated ORM migrations emit single-statement ADD CONSTRAINT FOREIGN KEY clauses that scan entire parent and child tables under strict locks. Splitting into NOT VALID followed by VALIDATE CONSTRAINT cuts write-blocking duration to milliseconds.",
    competitor: "Raw Prisma Migrate / Drizzle Kit Push",
    competitorRule:
      "Choose stock Prisma Migrate or Drizzle Kit push if you run tiny <50k-row databases or greenfield pre-launch tables; pair them with MigrateMint as soon as live customers depend on zero-downtime deploys.",
    pitfalls: [
      "Running ALTER TABLE ADD CONSTRAINT FOREIGN KEY directly holds SHARE ROW EXCLUSIVE across both tables during validation.",
      "Applying ALTER TABLE ALTER COLUMN SET NOT NULL directly performs a full sequential scan unless backed by a validated CHECK constraint.",
      "Executing drizzle-kit push straight against production without generating reviewable migration SQL files.",
    ],
    rows: [
      ["Constraint Lock Mode", "SHARE UPDATE EXCLUSIVE via NOT VALID + VALIDATE", "SHARE ROW EXCLUSIVE blocking concurrent writes"],
      ["New Row Enforcement", "Immediate on NOT VALID creation", "Immediate only after full table scan completes"],
      ["Rollback Safety", "Instant DROP CONSTRAINT IF EXISTS", "Manual lock contention under aborted migration"],
      ["CI Automation", "Exits non-zero on unguarded ADD CONSTRAINT", "Silently accepts table-wide locks in migration.sql"],
    ],
    faqs: [
      {
        q: "Does ADD CONSTRAINT ... NOT VALID still protect newly inserted rows?",
        a: "Yes. Postgres immediately enforces NOT VALID constraints on all new INSERT and UPDATE rows while skipping the initial blocking scan of historical data.",
      },
      {
        q: "What lock does VALIDATE CONSTRAINT take later?",
        a: "VALIDATE CONSTRAINT uses SHARE UPDATE EXCLUSIVE, allowing concurrent SELECT, INSERT, UPDATE, and DELETE queries to run normally.",
      },
      {
        q: "How do I safely set a column NOT NULL in Postgres 12+?",
        a: "Add CHECK (col IS NOT NULL) NOT VALID, validate it online, then run SET NOT NULL while Postgres reuses the validated check without a full scan.",
      },
      {
        q: "Should early-stage apps skip expand-contract?",
        a: "Before launch with under 10,000 rows, raw ORM migrations finish in milliseconds; once traffic grows, lock guards prevent sudden outages.",
      },
      {
        q: "How can I scan an existing prisma/migrations folder locally?",
        a: "Run npx -y github:gewenbo01-debug/migratemint-x402 --scan-dir ./prisma/migrations from your repository root.",
      },
    ],
  },
  {
    slug: "alter-column-type-expand-contract-pattern",
    title: "Alter Postgres Column Type Without Rewriting 10M Rows Under ACCESS EXCLUSIVE",
    description:
      "Replace table-rewriting ALTER COLUMN TYPE statements with dual-write expand-contract steps and keyset backfill batches.",
    summary:
      "Changing an INTEGER column to BIGINT or VARCHAR to TEXT forces Postgres to rewrite every heap page under an ACCESS EXCLUSIVE lock. MigrateMint detects column type rewrites and drafts the shadow-column expand-contract sequence automatically.",
    competitor: "Maintenance Window Downtime / pg_repack",
    competitorRule:
      "Choose a planned maintenance window or pg_repack if your application code cannot temporarily dual-write two columns; choose MigrateMint expand-contract whenever 99.99% uptime SLA requires live zero-downtime schema evolution.",
    pitfalls: [
      "Assuming VARCHAR(64) to VARCHAR(255) vs INTEGER to BIGINT behave identically — narrowing or changing binary representation rewrites every row.",
      "Running a single UPDATE table SET new_col = old_col without LIMIT batches, bloating WAL and stalling replicas.",
      "Dropping the legacy column in the same deploy before older application containers finish draining.",
    ],
    rows: [
      ["Table Lock Duration", "<50ms metadata ADD COLUMN", "Minutes-to-hours full heap & index rewrite"],
      ["WAL & Replication Spike", "Controlled 1,000-row keyset chunks", "Massive single-transaction WAL surge"],
      ["Pod Compatibility", "Old & new containers run side-by-side", "Immediate runtime SQL errors during rolling deploy"],
      ["Safety Net", "Rollback drops shadow column cleanly", "Requires point-in-time snapshot restore"],
    ],
    faqs: [
      {
        q: "Which ALTER COLUMN TYPE changes trigger a full Postgres table rewrite?",
        a: "Widening INTEGER to BIGINT, changing NUMERIC precision, or converting TIMESTAMPTZ/TEXT encodings generally requires rewriting every tuple.",
      },
      {
        q: "Why batch backfills in 1,000 to 5,000 row chunks?",
        a: "Small committed batches let autovacuum reclaim dead tuples between chunks and prevent replication lag spikes on read replicas.",
      },
      {
        q: "When is it safe to drop the old column?",
        a: "Only in a subsequent release after all live application replicas have stopped reading or writing the deprecated column.",
      },
      {
        q: "When is a planned maintenance window better than expand-contract?",
        a: "When legacy binaries cannot be updated for dual-write or the table is small enough to rewrite in under two seconds.",
      },
      {
        q: "Does MigrateMint detect unbatched UPDATE backfills?",
        a: "Yes. Rule MIG-08 flags UPDATE or DELETE statements lacking WHERE batch predicates or LIMIT clauses.",
      },
    ],
  },
  {
    slug: "create-index-concurrently-transaction-block-error",
    title: "Fix 'CREATE INDEX CONCURRENTLY Cannot Run Inside a Transaction Block'",
    description:
      "Prevent migration runner crashes caused by mixing BEGIN/COMMIT transactions or Prisma transaction wrappers with CONCURRENTLY index DDL.",
    summary:
      "Developers add CONCURRENTLY to avoid table locks, only to break production pipelines when ORM runners wrap the SQL file inside BEGIN and COMMIT. MigrateMint catches transaction-block conflicts before deployment.",
    competitor: "Manual psql Debugging / Squawk (Rust CLI)",
    competitorRule:
      "Choose Squawk if you only want a local Rust binary linter in pre-commit; choose MigrateMint if you also need transaction-block conflict detection, 3-phase expand-contract synthesis, MCP tool calls, and Prisma/Drizzle CLI integration.",
    pitfalls: [
      "Leaving BEGIN; ... COMMIT; around CREATE INDEX CONCURRENTLY or DROP INDEX CONCURRENTLY statements.",
      "Ignoring INVALID indexes left behind when a concurrent build fails mid-flight due to a uniqueness violation.",
      "Mixing ALTER TYPE ... ADD VALUE inside explicit multi-statement transactions on older Postgres versions.",
    ],
    rows: [
      ["Transaction Detection", "Flags CONCURRENTLY inside BEGIN/COMMIT (MIG-10)", "Fails only at production deploy runtime"],
      ["Invalid Index Recovery", "Includes DROP INDEX CONCURRENTLY IF EXISTS guidance", "Manual pg_index indisvalid cleanup"],
      ["Agent / CI Format", "Structured JSON + MCP + SARIF-ready findings", "Plain stderr text logs"],
      ["Fix Synthesis", "Outputs standalone autocommit phase SQL", "Error string only"],
    ],
    faqs: [
      {
        q: "Why can't Postgres execute CREATE INDEX CONCURRENTLY inside a transaction?",
        a: "Concurrent index creation runs across multiple internal snapshots and commits incrementally so writes are never blocked, which violates single-transaction atomicity.",
      },
      {
        q: "How do I run CONCURRENTLY migrations in Prisma or Flyway?",
        a: "Use standalone autocommit migration files or disable per-file transaction wrapping (for example Flyway mixed=false / non-transactional SQL) when issuing CONCURRENTLY.",
      },
      {
        q: "What happens if CREATE INDEX CONCURRENTLY fails halfway through?",
        a: "Postgres leaves the index marked INVALID in pg_index; drop it with DROP INDEX CONCURRENTLY before retrying.",
      },
      {
        q: "When should I use Squawk instead of MigrateMint?",
        a: "Use Squawk if your team already maintains a Rust toolchain pipeline exclusively for static Postgres AST linting without needing AI-agent MCP or rollout rewriting.",
      },
      {
        q: "Is MigrateMint's CLI free to run locally?",
        a: "Yes. Running npx -y github:gewenbo01-debug/migratemint-x402 --audit runs offline with zero API charges.",
      },
    ],
  },
  {
    slug: "ai-coding-agent-migration-guardrails-claude-cursor",
    title: "Stop AI Coding Agents From Dropping Production Columns in migration.sql",
    description:
      "Gate Claude Code, Cursor, and Codex generated database migrations with PreToolUse hooks and deterministic lock-safety audits.",
    summary:
      "AI coding assistants routinely generate destructive DROP COLUMN, TRUNCATE, and volatile DEFAULT now() migrations that pass local tests on empty dev databases but wipe data or freeze production. MigrateMint enforces deterministic pre-apply guardrails.",
    competitor: "Manual DBA PR Review / Staging Smoke Tests",
    competitorRule:
      "Choose manual DBA review if you are making complex multi-shard data architecture decisions; add MigrateMint as an automated first-pass gate so human reviewers never waste cycles catching missing CONCURRENTLY or lock_timeout clauses.",
    pitfalls: [
      "Testing AI-generated migrations only on a 10-row local Docker Postgres where ACCESS EXCLUSIVE locks complete in 2ms.",
      "Letting an autonomous agent run prisma migrate deploy or DROP COLUMN without an expand-contract deprecation cycle.",
      "Shipping volatile DEFAULT clock_timestamp() or random() on large tables without staged backfill.",
    ],
    rows: [
      ["Catch Destructive Drops", "Blocks DROP TABLE/COLUMN & TRUNCATE (MIG-06)", "Relies on hurried PR eye-balling"],
      ["Claude Code PreToolUse", "Included in $19 kit (blocks unsafe DDL before write)", "No local agent hook enforcement"],
      ["Deterministic Speed", "<5ms regex/AST pass with 0 LLM cost", "Minutes-to-hours human DBA queue"],
      ["MCP Integration", "Streamable HTTP + stdio MCP readOnlyHint=true", "Unavailable"],
    ],
    faqs: [
      {
        q: "Why do migrations pass locally in Docker but crash production?",
        a: "Local dev tables have dozens of rows so table-rewriting locks finish instantaneously, whereas production tables with millions of rows hold locks for minutes.",
      },
      {
        q: "How does MigrateMint protect Claude Code and Cursor sessions?",
        a: "Agents call audit_sql_migration via /mcp or trigger the included PreToolUse hook to block unsafe DDL before a migration file reaches Git.",
      },
      {
        q: "Does MigrateMint flag volatile DEFAULT expressions?",
        a: "Yes. Rule MIG-02 checks ADD COLUMN statements with volatile defaults like random() or clock_timestamp() that force tuple rewrites.",
      },
      {
        q: "Does MigrateMint replace human database architects?",
        a: "No. It automates mechanical lock-safety and expand-contract checks so engineers focus on domain modeling and query design.",
      },
      {
        q: "How do autonomous agents pay per call via x402?",
        a: "Agents send a standard EIP-3009 USDC payment signature on Base (eip155:8453) for $0.002 per audit or $0.003 per 3-phase rewrite.",
      },
    ],
  },
];
