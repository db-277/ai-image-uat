-- R-06: Provision public CDN bucket for offloaded creatives assets on UAT
INSERT INTO storage.buckets (id, name, public)
VALUES ('creatives', 'creatives', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS creatives_public_read ON storage.objects;
CREATE POLICY creatives_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'creatives');
