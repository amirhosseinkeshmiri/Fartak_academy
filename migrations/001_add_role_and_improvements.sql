-- Migration 001: Add role to users, extend discount table
-- Run this once against your PostgreSQL database before deploying the new code.

-- 1. Add role column to users table
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'user';

-- 2. Create an index for faster role lookups in middleware
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);

-- 3. To make yourself an admin, run:
--    UPDATE users SET role = 'admin' WHERE phone = '+98XXXXXXXXXX';

-- 4. Extend discount table with proper fields (safe - uses IF NOT EXISTS)
ALTER TABLE discount
  ADD COLUMN IF NOT EXISTS id SERIAL,
  ADD COLUMN IF NOT EXISTS type VARCHAR(10) NOT NULL DEFAULT 'percent',
  ADD COLUMN IF NOT EXISTS max_uses INTEGER DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS uses_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW();

-- 5. Create enrollments index for faster user course lookups
CREATE INDEX IF NOT EXISTS idx_enrollments_user_id ON enrollments (user_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_id ON enrollments (course_id);
