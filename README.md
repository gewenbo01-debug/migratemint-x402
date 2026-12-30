# MigrateMint x402 · Zero-Downtime SQL & Prisma/Drizzle Migration Lock Auditor

[![MCP Connector](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/migratemint-x402/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/migratemint-x402)
[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-migratemint-x402-bcb42f97/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-migratemint-x402-bcb42f97)


Zero-dependency deterministic SQL migration safety auditor & 3-phase Expand-Contract rewriter for **Postgres, Supabase, Prisma, Drizzle, and Alembic** via **x402 ($0.002 Base USDC)**, **Streamable HTTP / stdio MCP**, and **CLI**.

## Why MigrateMint?
- **Stops `ACCESS EXCLUSIVE` & `SHARE` Production Outages in <5ms**: Catches non-concurrent `CREATE INDEX`, `ALTER COLUMN TYPE`, unguarded `ADD CONSTRAINT FOREIGN KEY / CHECK`, missing `lock_timeout`, unsafe `DROP COLUMN`, `VACUUM FULL`, and unbounded backfills before CI merges.
- **Auto-Synthesizes Safe 3-Phase Expand-Contract Rollouts**: Outputs `SET lock_timeout = '2s'`, `NOT VALID` + `VALIDATE CONSTRAINT`, `CREATE INDEX CONCURRENTLY`, keyset backfill batches, and rollback SQL.
- **Zero-Auth Offline CLI & MCP**: Works on raw `.sql` / `prisma/migrations/**/migration.sql` / `drizzle/*.sql` without production DB credentials.

## Endpoints & Links
- **Live Site**: https://migratemint.psyverse.fun
- **Streamable HTTP MCP**: `https://migratemint.psyverse.fun/mcp`
- **Free Sample Audit**: `https://migratemint.psyverse.fun/api/sample/audit`
- **Paid x402 Routes (Base USDC)**:
  - `POST /api/migrate/audit` (`$0.002`)
  - `POST /api/migrate/rewrite` (`$0.003`)
  - `POST /api/migrate/tco` (`$0.002`)
  - `GET /api/migrate/fixtures` (`$0.002`)
- **CLI (`npx`)**:
  ```bash
  npx -y github:gewenbo01-debug/migratemint-x402 --audit --sample
  npx -y github:gewenbo01-debug/migratemint-x402 --rewrite --sample
  npx -y github:gewenbo01-debug/migratemint-x402 --scan-dir ./prisma/migrations
  ```
- **$19 MIT Self-Hosted Kit / $59 All-112-Kit Bundle**: https://sovereign-ai.psyverse.fun
- **Sovereign Payment Portal**: https://psyverse.fun/payment
