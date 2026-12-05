-- CreateEnum
CREATE TYPE "WaterQuality" AS ENUM ('EXCELLENT', 'GOOD', 'SUFFICIENT', 'POOR');

-- AlterTable
ALTER TABLE "beaches" ADD COLUMN     "has_beach_bar" BOOLEAN,
ADD COLUMN     "orientation" INTEGER,
ADD COLUMN     "water_quality" "WaterQuality";

-- AlterTable
ALTER TABLE "preferences" ADD COLUMN     "wants_beach_bar" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "wants_blue_flag" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "wants_nudism" BOOLEAN NOT NULL DEFAULT false;
