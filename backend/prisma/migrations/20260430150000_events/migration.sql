CREATE TABLE "Event" (
  "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
  "title" TEXT NOT NULL,
  "startAt" DATETIME NOT NULL,
  "endAt" DATETIME,
  "location" TEXT,
  "description" TEXT,
  "allDay" BOOLEAN NOT NULL DEFAULT false,
  "color" TEXT,
  "notifiedAt" DATETIME,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "Event_startAt_idx" ON "Event"("startAt");
CREATE INDEX "Event_active_startAt_idx" ON "Event"("active", "startAt");
