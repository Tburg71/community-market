-- CreateEnum
CREATE TYPE "TriageSignalKind" AS ENUM ('bid_collusion', 'queue_cancel');

-- CreateEnum
CREATE TYPE "TriageSignalStatus" AS ENUM ('open', 'dismissed');

-- AlterEnum
ALTER TYPE "TargetEntityType" ADD VALUE 'triage_signal_flag';

-- CreateTable
CREATE TABLE "triage_signal_flag" (
    "id" TEXT NOT NULL,
    "kind" "TriageSignalKind" NOT NULL,
    "status" "TriageSignalStatus" NOT NULL DEFAULT 'open',
    "dedupe_key" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "producer_id" TEXT,
    "product_id" TEXT,
    "win_count" INTEGER,
    "bad_order_count" INTEGER,
    "queue_cancel_count" INTEGER,
    "last_computed_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dismissed_ts" TIMESTAMP(3),
    "dismissed_by_admin_id" TEXT,

    CONSTRAINT "triage_signal_flag_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "triage_signal_flag_dedupe_key_key" ON "triage_signal_flag"("dedupe_key");

-- CreateIndex
CREATE INDEX "triage_signal_flag_status_kind_idx" ON "triage_signal_flag"("status", "kind");

-- AddForeignKey
ALTER TABLE "triage_signal_flag" ADD CONSTRAINT "triage_signal_flag_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "triage_signal_flag" ADD CONSTRAINT "triage_signal_flag_producer_id_fkey" FOREIGN KEY ("producer_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "triage_signal_flag" ADD CONSTRAINT "triage_signal_flag_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "triage_signal_flag" ADD CONSTRAINT "triage_signal_flag_dismissed_by_admin_id_fkey" FOREIGN KEY ("dismissed_by_admin_id") REFERENCES "person"("id") ON DELETE SET NULL ON UPDATE CASCADE;