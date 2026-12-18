-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "role" AS ENUM ('admin', 'director', 'supervisor', 'manager');

-- CreateTable
CREATE TABLE "dim_region" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "dim_region_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_store" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region_id" TEXT NOT NULL,
    "manager_name" TEXT NOT NULL,
    "mall_name" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "dim_store_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_store_alias" (
    "id" SERIAL NOT NULL,
    "store_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "alias" TEXT NOT NULL,

    CONSTRAINT "dim_store_alias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dim_user" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "role" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_scope" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "region_id" TEXT,
    "store_id" TEXT,

    CONSTRAINT "user_scope_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dim_region_name_key" ON "dim_region"("name");

-- CreateIndex
CREATE UNIQUE INDEX "dim_store_name_key" ON "dim_store"("name");

-- CreateIndex
CREATE INDEX "dim_store_region_id_idx" ON "dim_store"("region_id");

-- CreateIndex
CREATE UNIQUE INDEX "dim_store_alias_source_alias_key" ON "dim_store_alias"("source", "alias");

-- CreateIndex
CREATE UNIQUE INDEX "dim_user_username_key" ON "dim_user"("username");

-- CreateIndex
CREATE INDEX "user_scope_user_id_idx" ON "user_scope"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_scope_user_id_region_id_key" ON "user_scope"("user_id", "region_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_scope_user_id_store_id_key" ON "user_scope"("user_id", "store_id");

-- AddForeignKey
ALTER TABLE "dim_store" ADD CONSTRAINT "dim_store_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "dim_region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dim_store_alias" ADD CONSTRAINT "dim_store_alias_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "dim_store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_scope" ADD CONSTRAINT "user_scope_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "dim_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_scope" ADD CONSTRAINT "user_scope_region_id_fkey" FOREIGN KEY ("region_id") REFERENCES "dim_region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_scope" ADD CONSTRAINT "user_scope_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "dim_store"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- 手動加入：每一列權限範圍必須「剛好」指定一個分區或一個門市（Prisma schema 無法表達 CHECK 限制）
ALTER TABLE "user_scope" ADD CONSTRAINT "user_scope_exactly_one_target"
  CHECK (num_nonnulls("region_id", "store_id") = 1);
