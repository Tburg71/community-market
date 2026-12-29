-- CreateEnum
CREATE TYPE "DisputeNoShowParty" AS ENUM ('buyer', 'producer');

-- Clear stub rows from T8.1 (no reporter/order context yet)
DELETE FROM "dispute";

-- AlterTable
ALTER TABLE "dispute"
ADD COLUMN "reporter_id" TEXT NOT NULL,
ADD COLUMN "counterparty_id" TEXT NOT NULL,
ADD COLUMN "order_id" TEXT,
ADD COLUMN "note" VARCHAR(2000) NOT NULL,
ADD COLUMN "resolution_note" VARCHAR(2000),
ADD COLUMN "no_show_party" "DisputeNoShowParty",
ADD COLUMN "resolved_ts" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "dispute_reporter_id_idx" ON "dispute"("reporter_id");

-- CreateIndex
CREATE INDEX "dispute_counterparty_id_idx" ON "dispute"("counterparty_id");

-- CreateIndex
CREATE INDEX "dispute_order_id_idx" ON "dispute"("order_id");

-- AddForeignKey
ALTER TABLE "dispute" ADD CONSTRAINT "dispute_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispute" ADD CONSTRAINT "dispute_counterparty_id_fkey" FOREIGN KEY ("counterparty_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispute" ADD CONSTRAINT "dispute_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE SET NULL ON UPDATE CASCADE;