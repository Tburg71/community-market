-- CreateTable
CREATE TABLE "producer_onboarding" (
    "producer_id" TEXT NOT NULL,
    "current_step" INTEGER NOT NULL DEFAULT 1,
    "step1_complete" BOOLEAN NOT NULL DEFAULT false,
    "step2_complete" BOOLEAN NOT NULL DEFAULT false,
    "step3_complete" BOOLEAN NOT NULL DEFAULT false,
    "last_skipped_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "updated_ts" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "producer_onboarding_pkey" PRIMARY KEY ("producer_id")
);

-- AddForeignKey
ALTER TABLE "producer_onboarding" ADD CONSTRAINT "producer_onboarding_producer_id_fkey" FOREIGN KEY ("producer_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;