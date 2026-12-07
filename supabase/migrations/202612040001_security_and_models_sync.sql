-- Sync active Gemini model catalog & centralize owner-admin RLS helper

INSERT INTO public.models (provider_id, provider_model_id, display_name, modality, tier)
SELECT p.id, 'gemini-nano-banana-2.1', 'Gemini Nano Banana 2.1', 'img2img', 'Best Quality'
FROM public.providers p
WHERE p.slug = 'google-gemini'
ON CONFLICT (provider_id, provider_model_id) DO NOTHING;

CREATE OR REPLACE FUNCTION internal.is_owner_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users a
    WHERE a.status = 'active'
      AND LOWER(a.email) = LOWER(COALESCE(auth.jwt() ->> 'email', ''))
  );
$$;
