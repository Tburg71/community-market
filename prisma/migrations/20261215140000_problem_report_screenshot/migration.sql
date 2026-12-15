-- AlterEnum
ALTER TYPE "MediaUploadKind" ADD VALUE 'problem_report_screenshot';

-- AlterTable
ALTER TABLE "problem_report" ADD COLUMN "screenshot_media_upload_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "problem_report_screenshot_media_upload_id_key" ON "problem_report"("screenshot_media_upload_id");

-- AddForeignKey
ALTER TABLE "problem_report" ADD CONSTRAINT "problem_report_screenshot_media_upload_id_fkey" FOREIGN KEY ("screenshot_media_upload_id") REFERENCES "media_upload"("id") ON DELETE SET NULL ON UPDATE CASCADE;