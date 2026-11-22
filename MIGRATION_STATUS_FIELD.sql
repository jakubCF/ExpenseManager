-- Migration: Add status field to track entry states (pending, approved, rejected, deleted)
-- This migration adds a new 'status' column to the chrisexp table
-- The status field replaces the binary approved boolean with a more flexible state management

-- Add the status column if it doesn't exist
ALTER TABLE public.chrisexp
ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'pending';

-- Add a constraint to ensure only valid statuses are stored
ALTER TABLE public.chrisexp
ADD CONSTRAINT status_check CHECK (status IN ('pending', 'approved', 'rejected', 'deleted'));

-- Update existing records based on approved flag
-- This ensures backward compatibility with existing data
UPDATE public.chrisexp
SET status = 'approved'
WHERE approved = true AND status = 'pending';

-- Create an index on status for faster filtering
CREATE INDEX IF NOT EXISTS idx_chrisexp_status ON public.chrisexp(status);

-- Note: Keep the 'approved' column for backward compatibility with existing code
-- The 'approved' column will be used in conjunction with 'status' for a smooth transition
