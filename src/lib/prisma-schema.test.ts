import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";

const EXPECTED_TABLES = [
  "person",
  "role",
  "producer_profile",
  "producer_profile_slug_redirect",
  "order_trust_rating",
  "pickup_location",
  "producer_plan",
  "producer_delivery_config",
  "producer_onboarding",
  "product",
  "product_media",
  "product_channel",
  "batch",
  "batch_capacity_pool",
  "mto_offering_day_cap",
  "mto_capacity_group_day_cap",
  "auction",
  "bid",
  "order",
  "order_item",
  "order_skill_wanted",
  "queue_entry",
  "skill_wanted",
  "keyword_alert",
  "product_subscription",
  "payment_qr",
  "media_upload",
  "feedback",
  "feedback_vote",
  "system_config",
  "admin_action",
  "producer_application",
  "dispute",
  "sms_message",
  "sms_marketing_digest_item",
] as const;

const EXPECTED_ENUMS: Record<string, string[]> = {
  RoleKind: ["member", "producer", "admin", "founder"],
  TrustBadgeTier: ["new", "established", "trusted"],
  PickupLocationStatus: ["active", "removed"],
  ProductStatus: ["draft", "active", "paused"],
  ProductGrouping: ["food", "livestock"],
  SizeUnit: [
    "g",
    "kg",
    "oz",
    "lb",
    "ml",
    "l",
    "fl_oz",
    "gal",
    "half_gallon",
    "pint",
    "quart",
    "each",
    "dozen",
    "half_dozen",
    "other",
  ],
  ProductMediaKind: ["image", "video"],
  ProductChannelKind: ["buy_now", "auction", "trade"],
  BatchMode: ["batch", "made_to_order"],
  BatchStatus: [
    "scheduled",
    "open",
    "closed",
    "ready",
    "picked_up",
    "cancelled",
  ],
  AuctionStatus: ["open", "closed", "cancelled"],
  BidStatus: ["active", "won", "lost", "withdrawn", "provisional"],
  OrderStatus: ["ordered", "ready", "picked_up", "cancelled"],
  PaymentPref: ["cash", "trade", "either", "qr"],
  SaleChannel: ["buy_now", "auction", "trade", "queue"],
  FulfillmentKind: ["pickup", "delivery"],
  PickedUpSource: ["producer", "buyer", "auto"],
  QueueEntryStatus: [
    "waiting",
    "notified",
    "fulfilled",
    "cancelled",
    "expired",
  ],
  SkillWantedStatus: ["active", "removed"],
  KeywordAlertStatus: ["active", "paused"],
  ProductSubscriptionStatus: ["active", "paused"],
  PaymentQrPlatform: [
    "venmo",
    "cashapp",
    "paypal",
    "monero",
    "bitcoin",
    "other",
  ],
  PaymentQrStatus: ["active", "removed"],
  MediaUploadKind: [
    "image",
    "video",
    "qr",
    "producer_logo",
    "producer_profile_video",
    "problem_report_screenshot",
  ],
  MediaUploadStatus: ["pending", "processing", "ready", "failed", "orphaned"],
  FeedbackStatus: ["open", "planned", "in_progress", "done", "declined"],
  ProblemReportStatus: ["open", "investigating", "resolved", "closed"],
  AdminActionKind: [
    "producer_request_decision",
    "role_change",
    "person_sanction",
    "founder_transfer",
    "entity_removal",
    "entity_cancellation",
    "trust_rating_void",
    "feedback_moderation",
    "problem_report_moderation",
    "dispute_action",
    "system_config_change",
    "promotion_change",
    "producer_cap_lifo_pause",
    "other",
  ],
  TargetEntityType: [
    "person",
    "store",
    "product",
    "batch",
    "auction",
    "order",
    "order_trust_rating",
    "feedback",
    "problem_report",
    "dispute",
    "promotion",
    "system_config",
  ],
  ProducerPlanTier: ["free", "paid"],
  ProducerApplicationStatus: ["pending", "approved", "denied"],
  DisputeStatus: ["open", "investigating", "resolved", "dismissed"],
  DisputeNoShowParty: ["buyer", "producer"],
  SmsDirection: ["inbound", "outbound"],
  SmsDeliveryStatus: ["queued", "deferred", "sent", "delivered", "failed"],
  SmsCategory: ["transactional", "marketing", "compliance"],
  SmsMarketingKind: [
    "keyword_alert",
    "product_subscription",
    "batch_opening",
    "digest",
    "general",
  ],
};

function loadSchemaSource(): string {
  const schemaPath = path.join(process.cwd(), "prisma", "schema.prisma");
  return readFileSync(schemaPath, "utf8");
}

describe("prisma schema (static)", () => {
  it("defines expected core entities and no ProductCapacity", () => {
    const schema = loadSchemaSource();
    for (const table of EXPECTED_TABLES) {
      expect(schema).toMatch(new RegExp(`@@map\\("${table}"\\)`));
    }
    expect(EXPECTED_TABLES).toHaveLength(35);
    expect(schema).not.toMatch(/ProductCapacity/);
    expect(schema).not.toMatch(/product_capacity/);
  });

  it("declares every required enum with expected values", () => {
    const schema = loadSchemaSource();
    for (const [enumName, values] of Object.entries(EXPECTED_ENUMS)) {
      expect(schema).toContain(`enum ${enumName}`);
      for (const value of values) {
        expect(schema).toMatch(new RegExp(`^\\s+${value}\\s*$`, "m"));
      }
    }
  });
});

describe("prisma schema (database)", () => {
  const prisma = new PrismaClient();
  const hasDatabase = Boolean(process.env.DATABASE_URL);

  it.skipIf(!hasDatabase)("has all expected tables in the database", async () => {
    const rows = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name::text AS table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `;
    const tables = rows
      .map((row) => row.table_name)
      .filter((name) => name !== "_prisma_migrations")
      .sort();
    expect(tables).toHaveLength(EXPECTED_TABLES.length);
    expect(tables).toEqual([...EXPECTED_TABLES].sort());
  });

  it.skipIf(!hasDatabase)("stores PostgreSQL enums with expected labels", async () => {
    for (const enumName of Object.keys(EXPECTED_ENUMS)) {
      const rows = await prisma.$queryRaw<{ enumlabel: string }[]>`
        SELECT e.enumlabel::text AS enumlabel
        FROM pg_type t
        JOIN pg_enum e ON t.oid = e.enumtypid
        WHERE t.typname = ${enumName}
        ORDER BY e.enumsortorder
      `;
      const labels = rows.map((row) => row.enumlabel);
      expect(labels, enumName).toEqual(EXPECTED_ENUMS[enumName]);
    }
  });

  it.skipIf(!hasDatabase)("seeds SystemConfig trust defaults from §17", async () => {
    const config = await prisma.systemConfig.findUnique({ where: { id: 1 } });
    expect(config).not.toBeNull();
    expect(config?.trustRatingWindowDays).toBe(14);
    expect(config?.trustBadgeEstablishedMinWeighted).toBe(3);
    expect(config?.trustBadgeTrustedMinWeighted).toBe(10);
    expect(config?.trustBadgeEstablishedMinAverage).toBe(40);
    expect(config?.trustBadgeTrustedMinAverage).toBe(45);
    expect(config?.trustBadgeNewMaxWeighted).toBe(2);
  });
});