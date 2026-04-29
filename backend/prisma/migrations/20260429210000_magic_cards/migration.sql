-- CreateTable
CREATE TABLE "MagicCard" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "scryfallId" TEXT NOT NULL,
    "oracleId" TEXT,
    "name" TEXT NOT NULL,
    "setCode" TEXT NOT NULL,
    "setName" TEXT,
    "collectorNumber" TEXT,
    "rarity" TEXT,
    "manaCost" TEXT,
    "typeLine" TEXT,
    "oracleText" TEXT,
    "imageUrl" TEXT,
    "imageUrlSmall" TEXT,
    "lang" TEXT NOT NULL DEFAULT 'en',
    "foil" BOOLEAN NOT NULL DEFAULT false,
    "condition" TEXT NOT NULL DEFAULT 'NM',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "priceUsd" REAL,
    "priceClp" INTEGER,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "MagicCard_name_idx" ON "MagicCard"("name");
CREATE INDEX "MagicCard_setCode_idx" ON "MagicCard"("setCode");
CREATE UNIQUE INDEX "MagicCard_scryfallId_foil_condition_lang_key" ON "MagicCard"("scryfallId", "foil", "condition", "lang");
