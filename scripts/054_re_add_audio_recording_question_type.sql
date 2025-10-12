-- Re-add audio_recording to question_type enum if it does not exist.
-- This is to ensure the enum value is present, even if a previous migration was missed.
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_enum WHERE enumlabel = 'audio_recording' AND enumtypid = 'question_type'::regtype) THEN
        ALTER TYPE question_type ADD VALUE 'audio_recording';
    END IF;
END
$$;