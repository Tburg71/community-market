-- T3.x-SGC-2: shared batch-group capacity pool + MTO group day cap (CMC-169)

CREATE TABLE "batch_capacity_pool" (
    "creation_event_id" TEXT NOT NULL,
    "production_quantity" INTEGER,
    "available_quantity" INTEGER,
    "max_units_per_pickup_day" INTEGER,
    "lead_time_days" INTEGER,
    "listing_open_ts" TIMESTAMP(3),
    "listing_close_ts" TIMESTAMP(3),
    "max_pickup_days_ahead" INTEGER,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "batch_capacity_pool_pkey" PRIMARY KEY ("creation_event_id")
);

CREATE TABLE "mto_capacity_group_day_cap" (
    "creation_event_id" TEXT NOT NULL,
    "pickup_local_date" DATE NOT NULL,
    "committed_units" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "mto_capacity_group_day_cap_pkey" PRIMARY KEY ("creation_event_id","pickup_local_date")
);

ALTER TABLE "mto_capacity_group_day_cap" ADD CONSTRAINT "mto_capacity_group_day_cap_creation_event_id_fkey" FOREIGN KEY ("creation_event_id") REFERENCES "batch_capacity_pool"("creation_event_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Down migration (manual rollback):
-- ALTER TABLE "mto_capacity_group_day_cap" DROP CONSTRAINT "mto_capacity_group_day_cap_creation_event_id_fkey";
-- DROP TABLE "mto_capacity_group_day_cap";
-- DROP TABLE "batch_capacity_pool";