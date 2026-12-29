-- CreateEnum
CREATE TYPE "ProblemReportStatus" AS ENUM ('open', 'investigating', 'resolved', 'closed');

-- AlterEnum
ALTER TYPE "AdminActionKind" ADD VALUE 'problem_report_moderation';

-- AlterEnum
ALTER TYPE "TargetEntityType" ADD VALUE 'problem_report';

-- CreateTable
CREATE TABLE "problem_report" (
    "id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "page_url" TEXT,
    "user_agent" TEXT,
    "status" "ProblemReportStatus" NOT NULL DEFAULT 'open',
    "admin_note" TEXT,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_ts" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "problem_report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "problem_report_person_id_idx" ON "problem_report"("person_id");

-- CreateIndex
CREATE INDEX "problem_report_status_created_ts_idx" ON "problem_report"("status", "created_ts" DESC);

-- AddForeignKey
ALTER TABLE "problem_report" ADD CONSTRAINT "problem_report_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;