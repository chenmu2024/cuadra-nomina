CREATE TABLE "productRateLimit" (
  "userId" TEXT NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  "scope" TEXT NOT NULL,
  "windowStartedAt" TEXT NOT NULL,
  "requestCount" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("userId", "scope")
);
