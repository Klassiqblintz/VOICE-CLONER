-- Inworld AI Integration Migration
-- Adds Inworld-specific fields to User, Voice, Generation models
-- Creates VoiceDesign model for voice design feature

-- User table additions
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "inworldApiKey" TEXT;

-- Voice table additions
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "inworldVoiceId" TEXT;
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "inworldVoiceType" TEXT;
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "inworldModel" TEXT;
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "inworldDeliveryMode" TEXT;
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "inworldStabilityMode" TEXT;
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "source" TEXT DEFAULT 'fish';
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "designPrompt" TEXT;
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "designStabilityMode" TEXT;
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "proCloningStatus" TEXT;
ALTER TABLE "Voice" ADD COLUMN IF NOT EXISTS "proCloningJobId" TEXT;

-- Make fishModelId nullable
ALTER TABLE "Voice" ALTER COLUMN "fishModelId" DROP NOT NULL;

-- Add unique index on inworldVoiceId
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'Voice_inworldVoiceId_key'
  ) THEN
    CREATE UNIQUE INDEX "Voice_inworldVoiceId_key" ON "Voice" ("inworldVoiceId");
  END IF;
END $$;

-- Add index on inworldVoiceId
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'Voice_inworldVoiceId_idx'
  ) THEN
    CREATE INDEX "Voice_inworldVoiceId_idx" ON "Voice" ("inworldVoiceId");
  END IF;
END $$;

-- Generation table additions
ALTER TABLE "Generation" ADD COLUMN IF NOT EXISTS "inworldContextId" TEXT;
ALTER TABLE "Generation" ADD COLUMN IF NOT EXISTS "inworldModel" TEXT;
ALTER TABLE "Generation" ADD COLUMN IF NOT EXISTS "inworldDeliveryMode" TEXT;
ALTER TABLE "Generation" ADD COLUMN IF NOT EXISTS "inworldSteering" JSONB;

-- VoiceDesign table
DROP TABLE IF EXISTS "VoiceDesign";
CREATE TABLE "VoiceDesign" (
  id                TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId"          TEXT NOT NULL,
  "prompt"          TEXT NOT NULL,
  "stabilityMode"   TEXT NOT NULL,
  "voiceId"         TEXT,
  "status"          TEXT NOT NULL,
  "candidates"      JSONB,
  "createdAt"       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add foreign key for VoiceDesign.userId
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'VoiceDesign_userId_fkey'
  ) THEN
    ALTER TABLE "VoiceDesign" ADD CONSTRAINT "VoiceDesign_userId_fkey" 
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE;
  END IF;
END $$;

-- Add foreign key for VoiceDesign.voiceId
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'VoiceDesign_voiceId_fkey'
  ) THEN
    ALTER TABLE "VoiceDesign" ADD CONSTRAINT "VoiceDesign_voiceId_fkey" 
      FOREIGN KEY ("voiceId") REFERENCES "Voice"("id") ON DELETE SET NULL;
  END IF;
END $$;

-- Add index on VoiceDesign.userId
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'VoiceDesign_userId_idx'
  ) THEN
    CREATE INDEX "VoiceDesign_userId_idx" ON "VoiceDesign" ("userId");
  END IF;
END $$;

-- Add index on VoiceDesign.voiceId
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes WHERE indexname = 'VoiceDesign_voiceId_idx'
  ) THEN
    CREATE INDEX "VoiceDesign_voiceId_idx" ON "VoiceDesign" ("voiceId");
  END IF;
END $$;