-- CreateEnum
CREATE TYPE "SmsDirection" AS ENUM ('inbound', 'outbound');

-- CreateEnum
CREATE TYPE "SmsDeliveryStatus" AS ENUM ('queued', 'deferred', 'sent', 'delivered', 'failed');

-- CreateEnum
CREATE TYPE "SmsCategory" AS ENUM ('transactional', 'marketing', 'compliance');

-- CreateEnum
CREATE TYPE "SmsMarketingKind" AS ENUM ('keyword_alert', 'product_subscription', 'batch_opening', 'digest', 'general');

-- AlterTable
ALTER TABLE "person" ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'America/Chicago',
ADD COLUMN "sms_quiet_hours_start" INTEGER NOT NULL DEFAULT 21,
ADD COLUMN "sms_quiet_hours_end" INTEGER NOT NULL DEFAULT 8;

-- AlterTable
ALTER TABLE "system_config" ADD COLUMN "marketing_sms_limit_per_day" INTEGER NOT NULL DEFAULT 10;

-- CreateTable
CREATE TABLE "sms_message" (
    "id" TEXT NOT NULL,
    "person_id" TEXT,
    "phone_e164" TEXT NOT NULL,
    "direction" "SmsDirection" NOT NULL,
    "category" "SmsCategory",
    "marketing_kind" "SmsMarketingKind",
    "template_key" TEXT,
    "body" TEXT NOT NULL,
    "provider_sid" TEXT,
    "status" "SmsDeliveryStatus" NOT NULL,
    "scheduled_for_ts" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "error_message" TEXT,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sms_message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sms_marketing_digest_item" (
    "id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "deep_link" TEXT,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "included_in_digest_at" TIMESTAMP(3),

    CONSTRAINT "sms_marketing_digest_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sms_message_person_id_created_ts_idx" ON "sms_message"("person_id", "created_ts");

-- CreateIndex
CREATE INDEX "sms_message_phone_e164_direction_category_created_ts_idx" ON "sms_message"("phone_e164", "direction", "category", "created_ts");

-- CreateIndex
CREATE INDEX "sms_message_status_scheduled_for_ts_idx" ON "sms_message"("status", "scheduled_for_ts");

-- CreateIndex
CREATE INDEX "sms_marketing_digest_item_person_id_included_in_digest_at_idx" ON "sms_marketing_digest_item"("person_id", "included_in_digest_at");

-- AddForeignKey
ALTER TABLE "sms_message" ADD CONSTRAINT "sms_message_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sms_marketing_digest_item" ADD CONSTRAINT "sms_marketing_digest_item_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;