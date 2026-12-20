-- MTO offering batch fields (T3.x-MTO-2)

ALTER TABLE "batch" ADD COLUMN "lead_time_days" INTEGER;
ALTER TABLE "batch" ADD COLUMN "max_units_per_pickup_day" INTEGER;
ALTER TABLE "batch" ADD COLUMN "max_pickup_days_ahead" INTEGER;
ALTER TABLE "batch" ADD COLUMN "source_offering_batch_id" TEXT;

ALTER TABLE "batch" ALTER COLUMN "effective_pickup_window" DROP NOT NULL;

ALTER TABLE "system_config" ADD COLUMN "mto_max_pickup_days_ahead" INTEGER NOT NULL DEFAULT 60;

CREATE TABLE "mto_offering_day_cap" (
    "offering_batch_id" TEXT NOT NULL,
    "pickup_local_date" DATE NOT NULL,
    "committed_units" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "mto_offering_day_cap_pkey" PRIMARY KEY ("offering_batch_id","pickup_local_date")
);

CREATE INDEX "batch_source_offering_batch_id_idx" ON "batch"("source_offering_batch_id");
CREATE INDEX "batch_product_id_pickup_location_id_mode_idx" ON "batch"("product_id", "pickup_location_id", "mode");

ALTER TABLE "batch" ADD CONSTRAINT "batch_source_offering_batch_id_fkey" FOREIGN KEY ("source_offering_batch_id") REFERENCES "batch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "mto_offering_day_cap" ADD CONSTRAINT "mto_offering_day_cap_offering_batch_id_fkey" FOREIGN KEY ("offering_batch_id") REFERENCES "batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;