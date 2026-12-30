-- Enforce bucket-level file size (20 MB) and MIME allowlist on private studio buckets (UAT first).
UPDATE storage.buckets
SET file_size_limit = 20971520,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']
WHERE id IN ('garments', 'renders', 'personas');
