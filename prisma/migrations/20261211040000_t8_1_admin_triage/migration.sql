-- CreateEnum
CREATE TYPE "ProducerApplicationStatus" AS ENUM ('pending', 'approved', 'denied');

-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('open', 'investigating', 'resolved', 'dismissed');

-- CreateTable
CREATE TABLE "producer_application" (
    "id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "note" VARCHAR(500),
    "status" "ProducerApplicationStatus" NOT NULL DEFAULT 'pending',
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at_ts" TIMESTAMP(3),

    CONSTRAINT "producer_application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dispute" (
    "id" TEXT NOT NULL,
    "status" "DisputeStatus" NOT NULL DEFAULT 'open',
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dispute_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "producer_application_status_created_ts_idx" ON "producer_application"("status", "created_ts");

-- CreateIndex
CREATE INDEX "producer_application_person_id_status_idx" ON "producer_application"("person_id", "status");

-- CreateIndex
CREATE INDEX "dispute_status_created_ts_idx" ON "dispute"("status", "created_ts");

-- AddForeignKey
ALTER TABLE "producer_application" ADD CONSTRAINT "producer_application_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;