-- CreateTable
CREATE TABLE "producer_profile_slug_redirect" (
    "slug" VARCHAR(80) NOT NULL,
    "person_id" TEXT NOT NULL,
    "created_ts" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "producer_profile_slug_redirect_pkey" PRIMARY KEY ("slug")
);

-- AddForeignKey
ALTER TABLE "producer_profile_slug_redirect" ADD CONSTRAINT "producer_profile_slug_redirect_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "person"("id") ON DELETE CASCADE ON UPDATE CASCADE;