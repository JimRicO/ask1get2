CREATE TABLE public.cocktail_entries (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('recipe','ingredient')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  photo_path text CHECK (photo_path IS NULL OR split_part(photo_path, '/', 1) = user_id::text),
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

REVOKE ALL ON public.cocktail_entries FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cocktail_entries TO authenticated;
GRANT ALL ON public.cocktail_entries TO service_role;

CREATE INDEX cocktail_entries_user_updated_idx ON public.cocktail_entries (user_id, updated_at DESC);

ALTER TABLE public.cocktail_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own cocktail entries select" ON public.cocktail_entries
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Own cocktail entries insert" ON public.cocktail_entries
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Own cocktail entries update" ON public.cocktail_entries
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Own cocktail entries delete" ON public.cocktail_entries
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE TABLE public.cocktail_catalog (
  id integer PRIMARY KEY,
  recipe jsonb NOT NULL,
  drink_png text NOT NULL,
  card_png text NOT NULL
);

REVOKE ALL ON public.cocktail_catalog FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.cocktail_catalog TO authenticated;
GRANT ALL ON public.cocktail_catalog TO service_role;

ALTER TABLE public.cocktail_catalog ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users read cocktail catalog" ON public.cocktail_catalog
  FOR SELECT TO authenticated
  USING ((select auth.uid()) IS NOT NULL);

CREATE POLICY "Cocktail photos select own folder" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'cocktail-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "Cocktail photos insert own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'cocktail-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "Cocktail photos delete own folder" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'cocktail-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);