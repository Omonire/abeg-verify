-- Abeg Verify schema for Neon Postgres.
-- Run this in the Neon SQL editor, or run `npm run db:push` with Prisma.

CREATE TYPE "ReportStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'REVIEWED', 'CLOSED');

CREATE TABLE "Check" (
  "id"             TEXT PRIMARY KEY,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "verdict"        TEXT NOT NULL,
  "query"          TEXT NOT NULL,
  "nafdacNumber"   TEXT,
  "productName"    TEXT,
  "registryId"     INTEGER,
  "candidateCount" INTEGER NOT NULL DEFAULT 0,
  "reasons"        JSONB NOT NULL,
  "label"          JSONB,
  "usedVision"     BOOLEAN NOT NULL DEFAULT false,
  "provider"       TEXT
);

CREATE INDEX "Check_createdAt_idx" ON "Check" ("createdAt");
CREATE INDEX "Check_verdict_idx" ON "Check" ("verdict");

CREATE TABLE "Report" (
  "id"              TEXT PRIMARY KEY,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status"          "ReportStatus" NOT NULL DEFAULT 'DRAFT',
  "reference"       TEXT NOT NULL UNIQUE,
  "checkId"         TEXT REFERENCES "Check" ("id") ON DELETE SET NULL,
  "nafdacNumber"    TEXT,
  "productName"     TEXT,
  "manufacturer"    TEXT,
  "lotNumber"       TEXT,
  "expiryDate"      TEXT,
  "pharmacyName"    TEXT,
  "pharmacyAddress" TEXT,
  "state"           TEXT,
  "notes"           TEXT,
  "contactEmail"    TEXT,
  "photos"          JSONB,
  "submittedAt"     TIMESTAMP(3),
  "updatedAt"       TIMESTAMP(3) NOT NULL
);

CREATE INDEX "Report_status_createdAt_idx" ON "Report" ("status", "createdAt");
CREATE INDEX "Report_nafdacNumber_idx" ON "Report" ("nafdacNumber");
