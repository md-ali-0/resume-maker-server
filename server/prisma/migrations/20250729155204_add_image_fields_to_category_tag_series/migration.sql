/*
  Warnings:

  - A unique constraint covering the columns `[thumbnailId]` on the table `categories` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[imageId]` on the table `series` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[imageId]` on the table `tags` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "categories" ADD COLUMN     "thumbnailId" TEXT;

-- AlterTable
ALTER TABLE "series" ADD COLUMN     "imageId" TEXT;

-- AlterTable
ALTER TABLE "tags" ADD COLUMN     "imageId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "categories_thumbnailId_key" ON "categories"("thumbnailId");

-- CreateIndex
CREATE UNIQUE INDEX "series_imageId_key" ON "series"("imageId");

-- CreateIndex
CREATE UNIQUE INDEX "tags_imageId_key" ON "tags"("imageId");

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_thumbnailId_fkey" FOREIGN KEY ("thumbnailId") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tags" ADD CONSTRAINT "tags_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "series" ADD CONSTRAINT "series_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "files"("id") ON DELETE SET NULL ON UPDATE CASCADE;
