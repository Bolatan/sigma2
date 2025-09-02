-- Enable the citext extension for case-insensitive text
CREATE EXTENSION IF NOT EXISTS citext;

-- Alter the username column to be case-insensitive
-- This will prevent duplicate usernames that differ only in case
ALTER TABLE public.profiles
ALTER COLUMN username TYPE CITEXT;

-- The existing UNIQUE constraint on the username column will now be case-insensitive
-- because of the CITEXT type.
