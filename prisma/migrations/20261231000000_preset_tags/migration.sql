-- Add tags column to Preset
ALTER TABLE "Preset" ADD COLUMN "tags" TEXT NOT NULL DEFAULT '';
