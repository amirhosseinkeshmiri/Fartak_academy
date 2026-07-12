-- Migration 006: Weblog (blog) manager — posts and people reviews
-- Run this once against your PostgreSQL database before deploying the new code.
--   psql "$DATABASE_URL" -f migrations/006_blog.sql
-- or: npx tsx scripts/run-migration.ts 006_blog.sql

-- 1. Blog posts table -------------------------------------------------------
CREATE TABLE IF NOT EXISTS blog_posts (
  id          SERIAL PRIMARY KEY,
  title       VARCHAR(255) NOT NULL,
  excerpt     TEXT NOT NULL DEFAULT '',
  content     TEXT NOT NULL,
  category    VARCHAR(100) NOT NULL DEFAULT '',
  image       VARCHAR(500),
  status      VARCHAR(20) NOT NULL DEFAULT 'published', -- published | draft
  created_at  TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_status     ON blog_posts (status);
CREATE INDEX IF NOT EXISTS idx_blog_posts_created_at ON blog_posts (created_at DESC);

-- 2. Blog reviews (people reviews on each article) --------------------------
CREATE TABLE IF NOT EXISTS blog_reviews (
  id          SERIAL PRIMARY KEY,
  post_id     INTEGER NOT NULL REFERENCES blog_posts (id) ON DELETE CASCADE,
  user_id     VARCHAR(64),                              -- optional: logged-in author
  name        VARCHAR(120) NOT NULL,
  rating      SMALLINT NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT NOT NULL,
  status      VARCHAR(20) NOT NULL DEFAULT 'pending',    -- pending | approved | rejected
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_reviews_post_id ON blog_reviews (post_id);
CREATE INDEX IF NOT EXISTS idx_blog_reviews_status  ON blog_reviews (status);

-- 3. Seed the three legacy posts (safe to re-run — skips existing titles) ----
INSERT INTO blog_posts (title, excerpt, content, category, image)
SELECT
  'هوش مصنوعی و آینده کسب‌وکارها',
  'چطور هوش مصنوعی می‌تواند عملیات کسب‌وکار شما را بهبود دهد و بهره‌وری را افزایش دهد.',
  E'هوش مصنوعی به سرعت در حال تغییر دادن چشم‌انداز کسب‌وکارهای مدرن است. از اتوماسیون فرآیندهای تکراری گرفته تا تحلیل داده‌های پیچیده، این فناوری به سازمان‌ها کمک می‌کند تا با سرعت و دقت بیشتری تصمیم‌گیری کنند.\n\nشرکت‌هایی که زودتر این فناوری را پذیرفته‌اند، در بهره‌وری و سودآوری پیشرفت چشمگیری داشته‌اند. آینده از آن کسب‌وکارهایی است که می‌دانند چگونه از هوش مصنوعی به عنوان ابزار استراتژیک استفاده کنند.',
  'هوش مصنوعی',
  '/images/blog/ai-blog.jpg'
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE title = 'هوش مصنوعی و آینده کسب‌وکارها');

INSERT INTO blog_posts (title, excerpt, content, category, image)
SELECT
  'تکنیک‌های فروش موفق در سال 2025',
  'بهترین استراتژی‌ها و روش‌های افزایش فروش در بازار رقابتی امروز.',
  E'فروش در سال ۲۰۲۵ نیاز به رویکردی کاملاً متفاوت دارد. مشتریان امروزی آگاه‌تر و خواسته‌هایشان پیچیده‌تر از همیشه است. برای موفقیت در این بازار رقابتی، فروشندگان باید مهارت‌های جدیدی فرا بگیرند.\n\nاز استفاده از CRM های هوشمند گرفته تا تکنیک‌های فروش مشاوره‌ای، راه‌های بسیاری وجود دارند که می‌توانند به افزایش درآمد شما کمک کنند.',
  'فروش',
  '/images/blog/sale-blog.jpg'
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE title = 'تکنیک‌های فروش موفق در سال 2025');

INSERT INTO blog_posts (title, excerpt, content, category, image)
SELECT
  'اصول مالیات برای کسب‌وکارهای کوچک',
  'راهنمایی ساده و کاربردی برای مدیریت مالیات و کاهش ریسک‌ها.',
  E'مدیریت صحیح مالیات یکی از مهم‌ترین چالش‌های کسب‌وکارهای کوچک است. عدم آگاهی از قوانین مالیاتی می‌تواند به جریمه‌های سنگین منجر شود.\n\nدر این مقاله به بررسی اصول پایه مالیات بر ارزش افزوده، مالیات بر درآمد و نحوه صحیح ثبت مستندات مالی می‌پردازیم تا کسب‌وکار شما را از ریسک‌های مالیاتی دور نگه داریم.',
  'مالیات',
  '/images/blog/tax-blog.jpg'
WHERE NOT EXISTS (SELECT 1 FROM blog_posts WHERE title = 'اصول مالیات برای کسب‌وکارهای کوچک');
