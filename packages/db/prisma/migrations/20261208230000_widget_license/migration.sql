-- CreateTable
CREATE TABLE "WidgetLicense" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "domains" TEXT[],
    "accent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WidgetLicense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WidgetLicense_userId_key" ON "WidgetLicense"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "WidgetLicense_key_key" ON "WidgetLicense"("key");

-- AddForeignKey
ALTER TABLE "WidgetLicense" ADD CONSTRAINT "WidgetLicense_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

