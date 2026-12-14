-- Product draft status: new products default to draft; publish sets active (§6.3).
ALTER TYPE "ProductStatus" ADD VALUE 'draft';
ALTER TABLE "product" ALTER COLUMN "status" SET DEFAULT 'draft';