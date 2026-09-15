PRAGMA foreign_keys = ON;

CREATE UNIQUE INDEX IF NOT EXISTS "member_organization_user_uq"
  ON "member" ("organizationId", "userId");

CREATE TABLE "billingSubscription" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "plan" TEXT NOT NULL CHECK ("plan" IN ('profesional', 'despacho')),
  "status" TEXT NOT NULL CHECK ("status" IN ('active', 'trialing', 'canceling', 'past_due', 'canceled', 'expired', 'closed')),
  "currentPeriodStart" TEXT,
  "currentPeriodEnd" TEXT,
  "environment" TEXT NOT NULL CHECK ("environment" IN ('test', 'prod')),
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE INDEX "billingSubscription_user_status_idx"
  ON "billingSubscription" ("userId", "status", "currentPeriodEnd" DESC);

CREATE TABLE "billingWebhookEvent" (
  "eventType" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "storeId" TEXT NOT NULL,
  "environment" TEXT NOT NULL CHECK ("environment" IN ('test', 'prod')),
  "receivedAt" TEXT NOT NULL,
  PRIMARY KEY ("eventType", "eventId")
);

CREATE TABLE "calculationRun" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "organization" ("id") ON DELETE CASCADE,
  "createdBy" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "employeeRef" TEXT,
  "serviceYear" INTEGER NOT NULL,
  "salaryType" TEXT NOT NULL CHECK ("salaryType" IN ('fijo', 'variable', 'mixto')),
  "dailySalary" TEXT NOT NULL,
  "aguinaldoDays" TEXT NOT NULL,
  "vacationPremiumPct" TEXT NOT NULL,
  "vacationDays" INTEGER NOT NULL,
  "displayedFactor" TEXT NOT NULL,
  "estimatedFixedSbc" TEXT,
  "resultStatus" TEXT NOT NULL CHECK ("resultStatus" IN ('CALCULADO', 'REQUIERE_REVISION')),
  "ruleSetId" TEXT NOT NULL,
  "calculatedAt" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL
);

CREATE INDEX "calculationRun_org_created_idx"
  ON "calculationRun" ("organizationId", "createdAt" DESC);
CREATE INDEX "calculationRun_creator_idx"
  ON "calculationRun" ("createdBy");

CREATE TABLE "anniversaryReminder" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL REFERENCES "organization" ("id") ON DELETE CASCADE,
  "createdBy" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "employeeRef" TEXT NOT NULL,
  "dueDate" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending', 'completed')),
  "ruleSetId" TEXT NOT NULL,
  "createdAt" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);

CREATE INDEX "anniversaryReminder_org_due_idx"
  ON "anniversaryReminder" ("organizationId", "status", "dueDate");
CREATE INDEX "anniversaryReminder_creator_idx"
  ON "anniversaryReminder" ("createdBy");

CREATE TABLE "auditEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT REFERENCES "organization" ("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "action" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT,
  "createdAt" TEXT NOT NULL
);

CREATE INDEX "auditEvent_org_created_idx"
  ON "auditEvent" ("organizationId", "createdAt" DESC);
CREATE INDEX "auditEvent_user_created_idx"
  ON "auditEvent" ("userId", "createdAt" DESC);
