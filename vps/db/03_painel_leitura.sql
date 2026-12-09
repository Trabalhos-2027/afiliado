-- Usuário só-leitura para o painel do banco (pgAdmin): vê todas as tabelas do sistema,
-- não altera nada e não enxerga senhas (schema local_auth fica de fora).
-- Uso: psql -v senha='...' -f 03_painel_leitura.sql
SELECT 'CREATE ROLE painel_leitura LOGIN'
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'painel_leitura') \gexec
-- BYPASSRLS: as tabelas com RLS ligado (sem políticas) apareceriam vazias para ele
ALTER ROLE painel_leitura WITH LOGIN BYPASSRLS PASSWORD :'senha';
SELECT format('GRANT CONNECT ON DATABASE %I TO painel_leitura', current_database()) \gexec
GRANT USAGE ON SCHEMA public TO painel_leitura;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO painel_leitura;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO painel_leitura;
