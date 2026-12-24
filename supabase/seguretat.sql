-- SEGURETAT HOSTAL SOMNIS: només el compte de l'hostal pot llegir i modificar les reserves.
-- Abans d'executar-ho: crea l'usuari info@hostalsomnis.cat a Authentication > Users
-- i publica la versió de l'app amb el nou inici de sessió.
-- Es pot executar més d'una vegada sense perdre dades.
BEGIN;

CREATE TABLE IF NOT EXISTS public.bookings (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Treure totes les polítiques antigues (inclosa la d'accés lliure)
DO $$
DECLARE p RECORD;
BEGIN
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'bookings' LOOP
    EXECUTE format('DROP POLICY %I ON public.bookings', p.policyname);
  END LOOP;
END $$;

-- Sense sessió iniciada no hi ha cap accés
REVOKE ALL ON public.bookings FROM anon;
REVOKE ALL ON public.bookings FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO authenticated;

CREATE POLICY "Nomes compte Hostal" ON public.bookings
  FOR ALL TO authenticated
  USING ((SELECT auth.jwt() ->> 'email') = 'info@hostalsomnis.cat')
  WITH CHECK ((SELECT auth.jwt() ->> 'email') = 'info@hostalsomnis.cat');

-- Sincronització en temps real (només si encara no hi és)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'bookings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.bookings;
  END IF;
END $$;

COMMIT;
