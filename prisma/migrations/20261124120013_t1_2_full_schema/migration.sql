-- CreateEnum
CREATE TYPE "TrustBadgeTier" AS ENUM ('new', 'established', 'trusted');

-- CreateEnum
CREATE TYPE "PickupLocationStatus" AS ENUM ('active', 'removed');

-- CreateEnum
CREATE TYPE "ProductStatus" AS ENUM ('active', 'paused');

-- CreateEnum
CREATE TYPE "ProductGrouping" AS ENUM ('food', 'livestock');

-- CreateEnum
CREATE TYPE "SizeUnit" AS ENUM ('g', 'kg', 'oz', 'lb', 'ml', 'l', 'fl_oz', 'gal', 'half_gallon', 'pint', 'quart', 'each', 'dozen', 'half_dozen', 'other');

-- CreateEnum
CREATE TYPE "ProductMediaKind" AS ENUM ('image', 'video');

-- CreateEnum
CREATE TYPE "ProductChannelKind" AS ENUM ('buy_now', 'auction', 'trade');

-- CreateEnum
CREATE TYPE "BatchMode" AS ENUM ('batch', 'made_to_order');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('scheduled', 'open', 'closed', 'ready', 'picked_up', 'cancelled');

-- CreateEnum
CREATE TYPE "AuctionStatus" AS ENUM ('open', 'closed', 'cancelled');

-- CreateEnum
CREATE TYPE "BidStatus" AS ENUM ('active', 'won', 'lost', 'withdrawn', 'provisional');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('ordered', 'ready', 'picked_up', 'cancelled');

-- CreateEnum
CREATE TYPE "PaymentPref" AS ENUM ('cash', 'trade', 'either', 'qr');

-- CreateEnum
CREATE TYPE "SaleChannel" AS ENUM ('buy_now', 'auction', 'trade', 'queue');

-- CreateEnum
CREATE TYPE "FulfillmentKind" AS ENUM ('pickup', 'delivery');

-- CreateEnum
CREATE TYPE "PickedUpSource" AS ENUM ('producer', 'buyer', 'auto');

-- CreateEnum
CREATE TYPE "QueueEntryStatus" AS ENUM ('waiting', 'notified', 'fulfilled', 'cancelled', 'expired');

-- CreateEnum
CREATE TYPE "SkillWantedStatus" AS ENUM ('active', 'removed');

-- CreateEnum
CREATE TYPE "KeywordAlertStatus" AS ENUM ('active', 'paused');

-- CreateEnum
CREATE TYPE "ProductSubscriptionStatus" AS ENUM ('active', 'paused');

-- CreateEnum
CREATE TYPE "PaymentQrPlatform" AS ENUM ('venmo', 'cashapp', 'paypal', 'monero', 'bitcoin', 'other');

-- CreateEnum
CREATE TYPE "PaymentQrStatus" AS ENUM ('active', 'removed');

-- CreateEnum
CREATE TYPE "MediaUploadKind" AS ENUM ('image', 'video', 'qr', 'producer_logo', 'producer_profile_video');

-- CreateEnum
CREATE TYPE "MediaUploadStatus" AS ENUM ('pending', 'processing', 'ready', 'failed', 'orphaned');

-- CreateEnum
CREATE TYPE "FeedbackStatus" AS ENUM ('open', 'planned', 'in_progress', 'done', 'declined');

-- CreateEnum
CREATE TYPE "AdminActionKind" AS ENUM ('producer_request_decision', 'role_change', 'person_sanction', 'founder_transfer', 'entity_removal', 'entity_cancellation', 'trust_rating_void', 'feedback_moderation', 'dispute_action', 'system_config_change', 'promotion_change', 'other');

-- CreateEnum
CREATE TYPE "TargetEntityType" AS ENUM ('person', 'store', 'product', 'batch', 'auction', 'order', 'order_trust_rating', 'feedback', 'dispute', 'promotion', 'system_config');

-- CreateEnum
CREATE TYPE "ProducerPlanTier" AS ENUM ('free', 'paid');

-- AlterTable
ALTER TABLE "person" ADD COLUMN     "trust_badge_tier" "TrustBadgeTier" NOT NULL DEFAULT 'new',
ADD COLUMN     "trust_badge_updated_ts" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "system_config" ALTER COLUMN "updated_ts" DROP DEFAULT;

-- CreateTable
CREATE TABLE "producer_profile" (
    "person_id" TEXT NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "tagline" VARCHAR(200),
    "logo_media_upload_id" TEXT,
    "profile_video_media_upload_id" TEXT,
    "updated_ts" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "producer_profile_pkey" PRIMARY KEY ("person_id")
);

-- CreateTable
CREATE TABLE "order_trust_rating" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "rater_id" TEXT NOT NULL,
    "ratee_id" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "feedback_text" VARCHAR(1000),
    "submitted_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voided_ts" TIMESTAMP(3),

    CONSTRAINT "order_trust_rating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pickup_location" (
    "id" TEXT NOT NULL,
    "producer_id" TEXT NOT NULL,
    "label" TEXT,
    "street_address" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" VARCHAR(2) NOT NULL,
    "postal_code" VARCHAR(5) NOT NULL,
    "notes" TEXT,
    "pickup_hours" JSONB NOT NULL,
    "status" "PickupLocationStatus" NOT NULL DEFAULT 'active',
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pickup_location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "producer_plan" (
    "id" TEXT NOT NULL,
    "producer_id" TEXT NOT NULL,
    "tier" "ProducerPlanTier" NOT NULL DEFAULT 'free',
    "paid_through_ts" TIMESTAMP(3),
    "notes" TEXT,
    "updated_ts" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "producer_plan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "producer_delivery_config" (
    "producer_id" TEXT NOT NULL,
    "delivery_available_default" BOOLEAN NOT NULL DEFAULT false,
    "delivery_radius_zips" JSONB,
    "delivery_fee_cents" INTEGER,

    CONSTRAINT "producer_delivery_config_pkey" PRIMARY KEY ("producer_id")
);

-- CreateTable
CREATE TABLE "product" (
    "id" TEXT NOT NULL,
    "producer_id" TEXT NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "grouping" "ProductGrouping" NOT NULL,
    "size_value" DECIMAL(12,4) NOT NULL,
    "size_unit" "SizeUnit" NOT NULL,
    "size_unit_note" TEXT,
    "default_batch_quantity" INTEGER,
    "delivery_available" BOOLEAN NOT NULL DEFAULT false,
    "delivery_radius_zips_override" JSONB,
    "delivery_fee_cents_override" INTEGER,
    "status" "ProductStatus" NOT NULL DEFAULT 'active',
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_media" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "kind" "ProductMediaKind" NOT NULL,
    "url" TEXT NOT NULL,
    "poster_url" TEXT,
    "position" INTEGER NOT NULL,
    "uploaded_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "product_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_channel" (
    "product_id" TEXT NOT NULL,
    "channel" "ProductChannelKind" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "config" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "product_channel_pkey" PRIMARY KEY ("product_id","channel")
);

-- CreateTable
CREATE TABLE "batch" (
    "id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "creation_event_id" TEXT NOT NULL,
    "pickup_location_id" TEXT NOT NULL,
    "mode" "BatchMode" NOT NULL,
    "production_quantity" INTEGER,
    "available_quantity" INTEGER,
    "open_ts" TIMESTAMP(3) NOT NULL,
    "close_ts" TIMESTAMP(3) NOT NULL,
    "ready_ts" TIMESTAMP(3) NOT NULL,
    "effective_pickup_window" JSONB NOT NULL,
    "pickup_window_override" JSONB,
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "status" "BatchStatus" NOT NULL DEFAULT 'scheduled',
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ready_actual_ts" TIMESTAMP(3),
    "picked_up_ts" TIMESTAMP(3),

    CONSTRAINT "batch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auction" (
    "id" TEXT NOT NULL,
    "batch_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reserve_cents" INTEGER,
    "starts_ts" TIMESTAMP(3) NOT NULL,
    "ends_ts" TIMESTAMP(3) NOT NULL,
    "confirm_window_hours" INTEGER NOT NULL DEFAULT 24,
    "status" "AuctionStatus" NOT NULL DEFAULT 'open',
    "winning_bid_id" TEXT,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_ts" TIMESTAMP(3),

    CONSTRAINT "auction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bid" (
    "id" TEXT NOT NULL,
    "auction_id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "placed_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "BidStatus" NOT NULL DEFAULT 'active',

    CONSTRAINT "bid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order" (
    "id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "producer_id" TEXT NOT NULL,
    "batch_id" TEXT,
    "status" "OrderStatus" NOT NULL DEFAULT 'ordered',
    "payment_preference" "PaymentPref" NOT NULL,
    "member_note" TEXT,
    "sale_channel" "SaleChannel" NOT NULL,
    "winning_bid_id" TEXT,
    "fulfillment_method" "FulfillmentKind" NOT NULL,
    "pickup_location_snapshot" JSONB,
    "delivery_fee_cents" INTEGER,
    "settled_amount_cents" INTEGER,
    "settled_notes" TEXT,
    "picked_up_source" "PickedUpSource",
    "requested_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ready_ts" TIMESTAMP(3),
    "picked_up_ts" TIMESTAMP(3),

    CONSTRAINT "order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_item" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_cents" INTEGER NOT NULL,

    CONSTRAINT "order_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_skill_wanted" (
    "order_id" TEXT NOT NULL,
    "skill_wanted_id" TEXT NOT NULL,

    CONSTRAINT "order_skill_wanted_pkey" PRIMARY KEY ("order_id","skill_wanted_id")
);

-- CreateTable
CREATE TABLE "queue_entry" (
    "id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "batch_id" TEXT,
    "quantity" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "joined_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "target_date" DATE,
    "status" "QueueEntryStatus" NOT NULL DEFAULT 'waiting',
    "notified_ts" TIMESTAMP(3),

    CONSTRAINT "queue_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skill_wanted" (
    "id" TEXT NOT NULL,
    "producer_id" TEXT NOT NULL,
    "skill" TEXT NOT NULL,
    "description" VARCHAR(300),
    "status" "SkillWantedStatus" NOT NULL DEFAULT 'active',
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skill_wanted_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "keyword_alert" (
    "id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "status" "KeywordAlertStatus" NOT NULL DEFAULT 'active',
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_notified_ts" TIMESTAMP(3),

    CONSTRAINT "keyword_alert_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_subscription" (
    "id" TEXT NOT NULL,
    "member_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "status" "ProductSubscriptionStatus" NOT NULL DEFAULT 'active',
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_notified_ts" TIMESTAMP(3),

    CONSTRAINT "product_subscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_qr" (
    "id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "platform" "PaymentQrPlatform" NOT NULL,
    "label" TEXT,
    "handle" VARCHAR(100),
    "qr_image_url" TEXT NOT NULL,
    "note" TEXT,
    "status" "PaymentQrStatus" NOT NULL DEFAULT 'active',
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_qr_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media_upload" (
    "id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "product_id" TEXT,
    "kind" "MediaUploadKind" NOT NULL,
    "status" "MediaUploadStatus" NOT NULL DEFAULT 'pending',
    "source_url" TEXT NOT NULL,
    "processed_url" TEXT,
    "poster_url" TEXT,
    "bytes" INTEGER,
    "content_type" TEXT NOT NULL,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ready_ts" TIMESTAMP(3),

    CONSTRAINT "media_upload_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback" (
    "id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" "FeedbackStatus" NOT NULL DEFAULT 'open',
    "admin_note" TEXT,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_ts" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback_vote" (
    "id" TEXT NOT NULL,
    "feedback_id" TEXT NOT NULL,
    "person_id" TEXT NOT NULL,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feedback_vote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admin_action" (
    "id" TEXT NOT NULL,
    "admin_id" TEXT NOT NULL,
    "action" "AdminActionKind" NOT NULL,
    "target_person_id" TEXT,
    "target_entity_type" "TargetEntityType" NOT NULL,
    "target_entity_id" TEXT,
    "reason" TEXT NOT NULL,
    "ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_action_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "producer_profile_slug_key" ON "producer_profile"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "order_trust_rating_order_id_rater_id_key" ON "order_trust_rating"("order_id", "rater_id");

-- CreateIndex
CREATE INDEX "pickup_location_producer_id_idx" ON "pickup_location"("producer_id");

-- CreateIndex
CREATE UNIQUE INDEX "producer_plan_producer_id_key" ON "producer_plan"("producer_id");

-- CreateIndex
CREATE INDEX "product_producer_id_idx" ON "product"("producer_id");

-- CreateIndex
CREATE INDEX "product_media_product_id_idx" ON "product_media"("product_id");

-- CreateIndex
CREATE INDEX "batch_product_id_idx" ON "batch"("product_id");

-- CreateIndex
CREATE INDEX "batch_creation_event_id_idx" ON "batch"("creation_event_id");

-- CreateIndex
CREATE INDEX "batch_status_open_ts_idx" ON "batch"("status", "open_ts");

-- CreateIndex
CREATE UNIQUE INDEX "auction_winning_bid_id_key" ON "auction"("winning_bid_id");

-- CreateIndex
CREATE INDEX "auction_batch_id_idx" ON "auction"("batch_id");

-- CreateIndex
CREATE INDEX "bid_auction_id_idx" ON "bid"("auction_id");

-- CreateIndex
CREATE INDEX "bid_member_id_idx" ON "bid"("member_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_winning_bid_id_key" ON "order"("winning_bid_id");

-- CreateIndex
CREATE INDEX "order_member_id_idx" ON "order"("member_id");

-- CreateIndex
CREATE INDEX "order_producer_id_idx" ON "order"("producer_id");

-- CreateIndex
CREATE INDEX "order_batch_id_idx" ON "order"("batch_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_member_id_producer_id_batch_id_key" ON "order"("member_id", "producer_id", "batch_id");

-- CreateIndex
CREATE INDEX "order_item_order_id_idx" ON "order_item"("order_id");

-- CreateIndex
CREATE INDEX "queue_entry_product_id_status_position_idx" ON "queue_entry"("product_id", "status", "position");

-- CreateIndex
CREATE INDEX "queue_entry_member_id_idx" ON "queue_entry"("member_id");

-- CreateIndex
CREATE INDEX "skill_wanted_producer_id_idx" ON "skill_wanted"("producer_id");

-- CreateIndex
CREATE INDEX "keyword_alert_member_id_idx" ON "keyword_alert"("member_id");

-- CreateIndex
CREATE INDEX "product_subscription_member_id_idx" ON "product_subscription"("member_id");

-- CreateIndex
CREATE INDEX "product_subscription_product_id_idx" ON "product_subscription"("product_id");

-- CreateIndex
CREATE INDEX "payment_qr_person_id_idx" ON "payment_qr"("person_id");

-- CreateIndex
CREATE INDEX "media_upload_person_id_idx" ON "media_upload"("person_id");

-- CreateIndex
CREATE INDEX "media_upload_product_id_idx" ON "media_upload"("product_id");

-- CreateIndex
CREATE INDEX "feedback_person_id_idx" ON "feedback"("person_id");

-- CreateIndex
CREATE UNIQUE INDEX "feedback_vote_feedback_id_person_id_key" ON "feedback_vote"("feedback_id", "person_id");

-- CreateIndex
CREATE INDEX "admin_action_admin_id_idx" ON "admin_action"("admin_id");

-- CreateIndex
CREATE INDEX "admin_action_target_entity_type_target_entity_id_idx" ON "admin_action"("target_entity_type", "target_entity_id");

-- AddForeignKey
ALTER TABLE "producer_profile" ADD CONSTRAINT "producer_profile_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "producer_profile" ADD CONSTRAINT "producer_profile_logo_media_upload_id_fkey" FOREIGN KEY ("logo_media_upload_id") REFERENCES "media_upload"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "producer_profile" ADD CONSTRAINT "producer_profile_profile_video_media_upload_id_fkey" FOREIGN KEY ("profile_video_media_upload_id") REFERENCES "media_upload"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_trust_rating" ADD CONSTRAINT "order_trust_rating_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_trust_rating" ADD CONSTRAINT "order_trust_rating_rater_id_fkey" FOREIGN KEY ("rater_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_trust_rating" ADD CONSTRAINT "order_trust_rating_ratee_id_fkey" FOREIGN KEY ("ratee_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pickup_location" ADD CONSTRAINT "pickup_location_producer_id_fkey" FOREIGN KEY ("producer_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "producer_plan" ADD CONSTRAINT "producer_plan_producer_id_fkey" FOREIGN KEY ("producer_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "producer_delivery_config" ADD CONSTRAINT "producer_delivery_config_producer_id_fkey" FOREIGN KEY ("producer_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_producer_id_fkey" FOREIGN KEY ("producer_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_media" ADD CONSTRAINT "product_media_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_channel" ADD CONSTRAINT "product_channel_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch" ADD CONSTRAINT "batch_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batch" ADD CONSTRAINT "batch_pickup_location_id_fkey" FOREIGN KEY ("pickup_location_id") REFERENCES "pickup_location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction" ADD CONSTRAINT "auction_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auction" ADD CONSTRAINT "auction_winning_bid_id_fkey" FOREIGN KEY ("winning_bid_id") REFERENCES "bid"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid" ADD CONSTRAINT "bid_auction_id_fkey" FOREIGN KEY ("auction_id") REFERENCES "auction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid" ADD CONSTRAINT "bid_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_producer_id_fkey" FOREIGN KEY ("producer_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order" ADD CONSTRAINT "order_winning_bid_id_fkey" FOREIGN KEY ("winning_bid_id") REFERENCES "bid"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_item" ADD CONSTRAINT "order_item_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_skill_wanted" ADD CONSTRAINT "order_skill_wanted_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_skill_wanted" ADD CONSTRAINT "order_skill_wanted_skill_wanted_id_fkey" FOREIGN KEY ("skill_wanted_id") REFERENCES "skill_wanted"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_entry" ADD CONSTRAINT "queue_entry_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill_wanted" ADD CONSTRAINT "skill_wanted_producer_id_fkey" FOREIGN KEY ("producer_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "keyword_alert" ADD CONSTRAINT "keyword_alert_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_subscription" ADD CONSTRAINT "product_subscription_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_subscription" ADD CONSTRAINT "product_subscription_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_qr" ADD CONSTRAINT "payment_qr_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_upload" ADD CONSTRAINT "media_upload_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media_upload" ADD CONSTRAINT "media_upload_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_vote" ADD CONSTRAINT "feedback_vote_feedback_id_fkey" FOREIGN KEY ("feedback_id") REFERENCES "feedback"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedback_vote" ADD CONSTRAINT "feedback_vote_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_action" ADD CONSTRAINT "admin_action_admin_id_fkey" FOREIGN KEY ("admin_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "admin_action" ADD CONSTRAINT "admin_action_target_person_id_fkey" FOREIGN KEY ("target_person_id") REFERENCES "person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
