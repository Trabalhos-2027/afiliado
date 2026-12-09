-- Troca o endereço das imagens da Supabase pelo do novo domínio em todas as colunas de texto/JSON.
-- Uso: psql -v velho='https://x.supabase.co/storage/v1/object/public/' -v novo='https://dominio/storage/v1/object/public/' -f trocar-urls.sql
-- Tudo ou nada: se uma troca falhar, nenhuma vale.
SELECT set_config('migracao.velho', :'velho', false) AS v1, set_config('migracao.novo', :'novo', false) AS v2 \gset

DO $$
DECLARE
  c record;
  velho text := current_setting('migracao.velho');
  novo text := current_setting('migracao.novo');
  n bigint;
  total bigint := 0;
BEGIN
  IF velho NOT LIKE 'http%/storage/v1/object/public/' OR novo NOT LIKE 'http%/storage/v1/object/public/' OR velho = novo THEN
    RAISE EXCEPTION 'endereços inválidos: % -> %', velho, novo;
  END IF;
  FOR c IN
    SELECT table_name, column_name, data_type FROM information_schema.columns
    WHERE table_schema = 'public' AND data_type IN ('text', 'character varying', 'jsonb', 'json')
    ORDER BY table_name, column_name
  LOOP
    IF c.data_type IN ('jsonb', 'json') THEN
      EXECUTE format('UPDATE public.%I SET %I = replace(%I::text, $1, $2)::%s WHERE strpos(%I::text, $1) > 0',
        c.table_name, c.column_name, c.column_name, c.data_type, c.column_name) USING velho, novo;
    ELSE
      EXECUTE format('UPDATE public.%I SET %I = replace(%I, $1, $2) WHERE strpos(%I, $1) > 0',
        c.table_name, c.column_name, c.column_name, c.column_name) USING velho, novo;
    END IF;
    GET DIAGNOSTICS n = ROW_COUNT;
    IF n > 0 THEN
      RAISE NOTICE '  %.%: % linha(s)', c.table_name, c.column_name, n;
      total := total + n;
    END IF;
  END LOOP;
  RAISE NOTICE 'endereços trocados: % valor(es)', total;
END $$;
