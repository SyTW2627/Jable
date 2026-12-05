-- AlterTable
ALTER TABLE "preferences" ADD COLUMN     "needs_dogs" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "needs_parking" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "plans" TEXT[] DEFAULT ARRAY[]::TEXT[];
