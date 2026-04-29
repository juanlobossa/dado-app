-- AlterTable
ALTER TABLE "Product" ADD COLUMN "shopifyProductId" TEXT;
ALTER TABLE "Product" ADD COLUMN "shopifyVariantId" TEXT;
ALTER TABLE "Product" ADD COLUMN "shopifyInventoryItemId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Product_shopifyProductId_key" ON "Product"("shopifyProductId");
