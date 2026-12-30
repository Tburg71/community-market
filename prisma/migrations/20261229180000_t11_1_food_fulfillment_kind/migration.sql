-- CreateEnum
CREATE TYPE "FoodFulfillmentKind" AS ENUM ('ready_now', 'made_for_pickup');

-- AlterTable
ALTER TABLE "product" ADD COLUMN "food_fulfillment_kind" "FoodFulfillmentKind";