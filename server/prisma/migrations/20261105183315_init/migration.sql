-- CreateEnum
CREATE TYPE "Island" AS ENUM ('TENERIFE', 'GRAN_CANARIA', 'LANZAROTE', 'FUERTEVENTURA', 'LA_PALMA', 'LA_GOMERA', 'EL_HIERRO', 'LA_GRACIOSA');

-- CreateEnum
CREATE TYPE "Surface" AS ENUM ('SAND', 'PEBBLES', 'ROCK', 'MIXED');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "ReportType" AS ENUM ('JELLYFISH', 'RED_FLAG', 'YELLOW_FLAG', 'GREEN_FLAG', 'PARKING_FULL', 'CROWDED', 'DIRTY', 'OTHER');

-- CreateTable
CREATE TABLE "beaches" (
    "id" SERIAL NOT NULL,
    "osm_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "island" "Island" NOT NULL,
    "municipality" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "marine_latitude" DOUBLE PRECISION,
    "marine_longitude" DOUBLE PRECISION,
    "surface" "Surface",
    "has_lifeguard" BOOLEAN,
    "is_accessible" BOOLEAN,
    "calm_water" BOOLEAN,
    "surf_spot" BOOLEAN,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "beaches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conditions" (
    "id" SERIAL NOT NULL,
    "beach_id" INTEGER NOT NULL,
    "time" TIMESTAMP(3) NOT NULL,
    "wave_height" DOUBLE PRECISION,
    "wave_period" DOUBLE PRECISION,
    "wave_direction" INTEGER,
    "wind_speed" DOUBLE PRECISION,
    "wind_gusts" DOUBLE PRECISION,
    "wind_direction" INTEGER,
    "water_temperature" DOUBLE PRECISION,
    "air_temperature" DOUBLE PRECISION,
    "uv_index" DOUBLE PRECISION,
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conditions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preferences" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "max_wave_height" DOUBLE PRECISION,
    "max_wind_speed" DOUBLE PRECISION,
    "min_water_temperature" DOUBLE PRECISION,
    "preferred_surface" "Surface",
    "wants_calm_water" BOOLEAN NOT NULL DEFAULT false,
    "wants_surf" BOOLEAN NOT NULL DEFAULT false,
    "needs_accessible" BOOLEAN NOT NULL DEFAULT false,
    "needs_lifeguard" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" SERIAL NOT NULL,
    "beach_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "type" "ReportType" NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "favorites" (
    "user_id" INTEGER NOT NULL,
    "beach_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "favorites_pkey" PRIMARY KEY ("user_id","beach_id")
);

-- CreateTable
CREATE TABLE "ratings" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "beach_id" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ratings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "beaches_osm_id_key" ON "beaches"("osm_id");

-- CreateIndex
CREATE UNIQUE INDEX "beaches_slug_key" ON "beaches"("slug");

-- CreateIndex
CREATE INDEX "beaches_island_idx" ON "beaches"("island");

-- CreateIndex
CREATE UNIQUE INDEX "conditions_beach_id_time_key" ON "conditions"("beach_id", "time");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "preferences_user_id_key" ON "preferences"("user_id");

-- CreateIndex
CREATE INDEX "reports_beach_id_expires_at_idx" ON "reports"("beach_id", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "ratings_user_id_beach_id_key" ON "ratings"("user_id", "beach_id");

-- AddForeignKey
ALTER TABLE "conditions" ADD CONSTRAINT "conditions_beach_id_fkey" FOREIGN KEY ("beach_id") REFERENCES "beaches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preferences" ADD CONSTRAINT "preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_beach_id_fkey" FOREIGN KEY ("beach_id") REFERENCES "beaches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "favorites" ADD CONSTRAINT "favorites_beach_id_fkey" FOREIGN KEY ("beach_id") REFERENCES "beaches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ratings" ADD CONSTRAINT "ratings_beach_id_fkey" FOREIGN KEY ("beach_id") REFERENCES "beaches"("id") ON DELETE CASCADE ON UPDATE CASCADE;
