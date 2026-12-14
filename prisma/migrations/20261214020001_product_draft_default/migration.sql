-- New products default to draft until published.
ALTER TABLE "product" ALTER COLUMN "status" SET DEFAULT 'draft';