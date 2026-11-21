-- CreateEnum
CREATE TYPE "RoleKind" AS ENUM ('member', 'producer', 'admin', 'founder');

-- CreateTable
CREATE TABLE "person" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "phone_e164" TEXT NOT NULL,
    "sms_opt_in" BOOLEAN NOT NULL DEFAULT true,
    "postal_code" VARCHAR(5),
    "email_verified" TIMESTAMP(3),
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role" (
    "person_id" TEXT NOT NULL,
    "role" "RoleKind" NOT NULL,
    "granted_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_pkey" PRIMARY KEY ("person_id","role")
);

-- CreateTable
CREATE TABLE "system_config" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "home_country" TEXT NOT NULL DEFAULT 'US',
    "feedback_vote_daily_limit" INTEGER NOT NULL DEFAULT 20,
    "keyword_rate_limit_per_day" INTEGER NOT NULL DEFAULT 5,
    "keyword_digest_threshold" INTEGER NOT NULL DEFAULT 5,
    "auction_confirm_window_hours_default" INTEGER NOT NULL DEFAULT 24,
    "auction_min_confirm_window_hours" INTEGER NOT NULL DEFAULT 1,
    "auction_bid_minimum_cents" INTEGER NOT NULL DEFAULT 100,
    "auction_close_job_interval_seconds" INTEGER NOT NULL DEFAULT 60,
    "cart_hold_minutes" INTEGER NOT NULL DEFAULT 30,
    "order_auto_confirm_days" INTEGER NOT NULL DEFAULT 7,
    "max_qrs_per_person" INTEGER NOT NULL DEFAULT 10,
    "media_free_max_images" INTEGER NOT NULL DEFAULT 6,
    "media_free_max_videos" INTEGER NOT NULL DEFAULT 1,
    "media_free_max_video_seconds" INTEGER NOT NULL DEFAULT 60,
    "media_paid_max_images" INTEGER NOT NULL DEFAULT 12,
    "media_paid_max_videos" INTEGER NOT NULL DEFAULT 3,
    "media_paid_max_video_seconds" INTEGER NOT NULL DEFAULT 180,
    "max_processed_image_bytes" INTEGER NOT NULL DEFAULT 8000000,
    "max_processed_qr_bytes" INTEGER NOT NULL DEFAULT 2000000,
    "support_modal_enabled" BOOLEAN NOT NULL DEFAULT true,
    "support_modal_text" TEXT NOT NULL DEFAULT '',
    "support_funding_enabled" BOOLEAN NOT NULL DEFAULT false,
    "support_funding_target_cents" INTEGER NOT NULL DEFAULT 0,
    "support_funding_raised_cents" INTEGER NOT NULL DEFAULT 0,
    "support_funding_period_label" TEXT NOT NULL DEFAULT '',
    "home_banner_text" TEXT NOT NULL DEFAULT '',
    "invite_code_required" BOOLEAN NOT NULL DEFAULT false,
    "invite_code" TEXT,
    "bid_collusion_threshold_wins" INTEGER NOT NULL DEFAULT 3,
    "bid_collusion_threshold_cancellations" INTEGER NOT NULL DEFAULT 2,
    "queue_cancel_flag_threshold" INTEGER NOT NULL DEFAULT 3,
    "queue_cancel_flag_window_days" INTEGER NOT NULL DEFAULT 30,
    "otp_max_per_hour_per_phone" INTEGER NOT NULL DEFAULT 5,
    "otp_max_attempts_per_code" INTEGER NOT NULL DEFAULT 10,
    "trust_rating_window_days" INTEGER NOT NULL DEFAULT 14,
    "trust_badge_established_min_weighted" INTEGER NOT NULL DEFAULT 3,
    "trust_badge_trusted_min_weighted" INTEGER NOT NULL DEFAULT 10,
    "trust_badge_established_min_average" INTEGER NOT NULL DEFAULT 40,
    "trust_badge_trusted_min_average" INTEGER NOT NULL DEFAULT 45,
    "trust_badge_new_max_weighted" INTEGER NOT NULL DEFAULT 2,
    "updated_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_config_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "person_email_key" ON "person"("email");

-- CreateIndex
CREATE UNIQUE INDEX "person_phone_e164_key" ON "person"("phone_e164");

-- AddForeignKey
ALTER TABLE "role" ADD CONSTRAINT "role_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
