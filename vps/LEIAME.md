# Conexões Creators na VPS (sem Supabase e sem Vercel)

Tudo nesta pasta está pronto e testado.

**Situação (10/12/2026): migração feita.** O site oficial é `https://creators.cnxcomunidade.com`, na VPS.
- A Vercel só redireciona: Root Directory `vps/vercel-redirecionar`, redirecionamento temporário (307). Para voltar atrás: Root Directory vazio e redeploy.
- Publicação automática: cada push na `main` avisa o Coolify (webhook do GitHub, assinado com a chave que o Coolify gerou), que publica a versão nova sozinho.
- A Supabase continua intacta, sem uso. A última cópia dela está na VPS em `vps/migracao/20261210-010048`.
- Ainda vazio no Coolify: `TIKTOK_*`, `META_*` (o botão "conectar TikTok/Instagram" fica desligado; ninguém tinha conectado) e `INFINITEPAY_API_KEY` (opcional: o pagamento funciona só com `INFINITEPAY_HANDLE`).
- A `DATABASE_URL` da Vercel é secreta (não dá para ver). Para copiar da Supabase sem a senha do banco, foi usado um usuário temporário só de leitura (`pg_read_all_data` + `bypassrls`), criado e apagado no editor SQL.
O teste automático roda no GitHub a cada PR: `.github/workflows/vps-stack.yml`. Ele faz uma instalação nova e depois uma migração inteira a partir de uma "Supabase de mentira".

## Como fica

| Peça | Hoje | Na VPS |
|---|---|---|
| Site + API | Vercel | contêiner `app` (Node 22): um processo serve o site e a API |
| Banco | Supabase (Postgres) | contêiner `db` (Postgres 17, conexão com SSL, nunca exposto na internet) |
| Login | Supabase Auth | o próprio servidor (`server/vps/localSupabase.ts`): mesmas senhas, mesmos ids |
| Fotos e arquivos | Supabase Storage | disco da VPS (volume `uploads`), nos mesmos caminhos `/storage/v1/...` |
| HTTPS | Vercel | Coolify (ou Caddy, sem painel) com Let's Encrypt |
| Backup | Supabase | contêiner `backup`: banco + imagens todo dia às 03:30, guarda 14 dias |
| Ver tabelas | painel da Supabase | pgAdmin em `banco.cnxcomunidade.com`, com usuário só-leitura |
| Painel do servidor | — | Coolify: deploy automático a cada push na main, logs, CPU/memória, reiniciar |

O login e os arquivos respondem nos mesmos endereços que a Supabase usava. Por isso o código do site e da API continua igual.
No código que já existia mudaram só duas linhas, e as duas só ligam com `AUTH_PROVIDER=local`:
- `server/index.ts`: registra o login e os arquivos locais.
- `client/src/lib/supabase.ts`: aceita o login no próprio domínio.

## Endereços (domínio cnxcomunidade.com, comprado na Hostinger)

| Endereço | Para quê |
|---|---|
| `https://creators.cnxcomunidade.com` | site, API, login e arquivos |
| `https://banco.cnxcomunidade.com` | pgAdmin (ver tabelas, só leitura) |
| `https://painel.cnxcomunidade.com` | Coolify (painel do servidor) |

O endereço principal `cnxcomunidade.com` fica livre para outro uso.

**DNS** (hPanel da Hostinger → Domínios → cnxcomunidade.com → DNS / Nameservers): três registros `A`, todos com o IP da VPS e TTL 300.

| Tipo | Nome | Aponta para |
|---|---|---|
| A | `creators` | IP da VPS |
| A | `banco` | IP da VPS |
| A | `painel` | IP da VPS |

**Endereço de retorno** do TikTok e da Meta: `https://creators.cnxcomunidade.com/growth/progress`.
- Pode ser cadastrado antes da virada. O endereço antigo continua cadastrado e funcionando.
- Na Meta, inclua também `creators.cnxcomunidade.com` em "Domínios do app".

## Recomendações de compra

- **VPS:** Hostinger KVM 2 (2 vCPU, 8 GB, 100 GB NVMe), datacenter São Paulo, imagem "Ubuntu 24.04 com Coolify". Custa cerca de R$ 43/mês no plano longo; confira o preço no checkout.
  - Fontes: [Hostinger Coolify](https://www.hostinger.com/br/vps/hospedagem-coolify), [Hostinger VPS](https://www.hostinger.com/br/hospedagem-vps).
- **Domínio:** já comprado (`cnxcomunidade.com`). O e-mail de verificação da Hostinger precisa ser confirmado até 23/12/2026, senão o domínio é suspenso.
- **Painel:** Coolify, e não CyberPanel.
  - O CyberPanel é feito para sites PHP com MySQL e não gerencia bem app Node com PostgreSQL.
  - O Coolify sobe o `docker-compose.yml` direto do GitHub e cuida do HTTPS e dos deploys.
  - Fontes: [Coolify backups](https://coolify.io/docs/databases/backups), [CyberPanel + Node](https://community.cyberpanel.net/t/60534-issue-deploying-node-js-express-api-backend-on-cyberpanel-need-step-by-step-deployment-guidance).

## Dia da migração (passo a passo)

O Claude faz tudo por SSH. Fica com você:
- comprar a VPS (o domínio já está comprado);
- colar a senha da Supabase no arquivo `vps/.env.migracao`.

### 1. Preparar (sem afetar ninguém)

1. **DNS do domínio:** os três registros `A` da seção "Endereços" (`creators`, `banco` e `painel`).
2. **Na VPS:**
   ```bash
   git clone https://github.com/Trabalhos-2027/afiliado.git /opt/conexoes
   ```
3. **Configuração:**
   ```bash
   sh /opt/conexoes/vps/scripts/gerar-segredos.sh https://creators.cnxcomunidade.com banco.cnxcomunidade.com
   ```
   - Isso cria `vps/.env` com senhas novas.
   - Copie para lá os valores de hoje da Vercel: `OWNER_OPEN_ID`, `SALES_PANEL_ADMINS`, `INFINITEPAY_*`, `TIKTOK_*` e `META_*`.
4. **Subir o sistema:**
   - **Conta do Coolify:** só pode ser criada em `http://IP:8000/register` nos 10 minutos depois que o Coolify inicia (proteção contra robôs). Para reabrir a janela: `docker restart coolify` na VPS.
   - **Com Coolify:** em Settings, ponha o painel em `https://painel.cnxcomunidade.com`. Depois crie um recurso Docker Compose com o repositório e o arquivo `/vps/docker-compose.coolify.yml` (Base Directory `/`).
     - As senhas (banco, pgAdmin, chave interna) o próprio Coolify cria: não precisa do `gerar-segredos.sh` nem colar senhas. Elas aparecem em Environment Variables.
     - Ligue "Preserve Repository During Deployment".
     - Domínio do serviço `app`: `https://creators.cnxcomunidade.com:3000`.
     - Domínio do `pgadmin`: `https://banco.cnxcomunidade.com:80`.
     - Ligue o deploy automático.
   - **Sem painel:**
     ```bash
     docker compose -f vps/docker-compose.yml -f vps/docker-compose.caddy.yml --env-file vps/.env up -d --build
     ```
   - Deixe `INIT_SCHEMA=0`: o banco fica vazio, esperando a migração.

### 2. Ensaio (a Supabase só é lida; o site oficial continua na Vercel)

1. Grave o acesso à Supabase (quem tem a senha faz; ela não aparece na tela nem no chat):
   - Supabase → projeto → **Connect** → **Session pooler** → copie a URI e troque `[YOUR-PASSWORD]` pela senha do banco. A mesma URI está na Vercel, na variável `DATABASE_URL` (serve também a de porta 6543).
   - **Não use "Reset database password"**: isso derruba o site atual, que usa a senha de hoje.
   - Coolify → **Terminal** → servidor `localhost`, e rode:
   ```bash
   bash /opt/conexoes/vps/scripts/colar-acesso-supabase.sh
   ```
   Cole a URI e aperte Enter. O script testa a leitura e grava `vps/.env.migracao`.
2. Rode a migração:
   ```bash
   bash vps/scripts/migrar.sh
   ```
   O script:
   - copia banco, logins e lista de arquivos;
   - carrega tudo na VPS e confere a contagem de cada tabela;
   - baixa as imagens;
   - troca os endereços das imagens para o novo domínio.
3. Teste em `https://creators.cnxcomunidade.com`: entrar com uma conta real, loja, link de afiliado, admin, fotos e materiais.

### 3. Virada (fazer de noite; leva uns 10 minutos)

1. Rode de novo, para pegar o que entrou desde o ensaio:
   ```bash
   SOBRESCREVER=1 bash vps/scripts/migrar.sh
   ```
2. Ponha a Vercel para redirecionar:
   - O arquivo `vps/vercel-redirecionar/vercel.json` já aponta para `creators.cnxcomunidade.com`.
   - No projeto da Vercel, aponte o Root Directory para `vps/vercel-redirecionar`.
   - Efeito: links antigos (`afiliado-zeta.vercel.app/...`, com `?a=` e `&l=`) vão para o novo domínio, e os avisos de pagamento da InfinitePay que chegarem no endereço antigo são repassados para a VPS.
   - Confira que a query string segue no redirecionamento:
     ```bash
     curl -sI "https://afiliado-zeta.vercel.app/loja?a=teste&l=1"
     ```
3. Confira se algo foi gravado no site antigo durante a virada:
   ```bash
   bash vps/scripts/conferir-sobras.sh vps/migracao/<pasta>
   ```

### 4. Depois da virada

- **TikTok e Meta:** confirmar que `https://creators.cnxcomunidade.com/growth/progress` está cadastrado nos apps de desenvolvedor (se não foi feito antes).
- **InfinitePay:** os links novos já usam o domínio novo (vem de `APP_URL`). Os links antigos passam pelo redirecionamento da Vercel.
- **Landings** (lizintotal.com e xicleevc.com):
  - Trocar o link do botão Comprar para o novo domínio.
  - Para sair da Vercel de vez, elas também podem ir para a VPS (são outros repositórios).
- **Textos legais:** a Política de Privacidade e os documentos da Meta citam Supabase, Vercel e o domínio antigo. É preciso decidir o texto novo.
- **Desligar o antigo:** apagar `vps/.env.migracao` e `vps/migracao/`.
  - Depois de 30 dias tranquilos, desligar a Supabase e o projeto da Vercel.
  - Antes, baixe um último backup da Supabase.

## No dia a dia

- **Atualizar o sistema:**
  - Com Coolify, é automático a cada push na `main`.
  - Sem painel:
    ```bash
    git pull && docker compose -f vps/docker-compose.yml -f vps/docker-compose.caddy.yml --env-file vps/.env up -d --build
    ```
- **Backups:**
  - Listar:
    ```bash
    bash vps/scripts/restaurar-backup.sh
    ```
  - Voltar um backup:
    ```bash
    bash vps/scripts/restaurar-backup.sh db_AAAA-MM-DD_0330.dump
    ```
    Antes de restaurar, o script salva o estado atual.
  - Para ter uma cópia fora da VPS, ative o backup semanal da Hostinger. Se quiser, também dá para copiar o volume `backups` para um storage externo (Backblaze B2 ou Cloudflare R2, poucos reais por mês).
- **Ver tabelas:** abra `https://banco.cnxcomunidade.com` e entre com `PGADMIN_EMAIL` e `PGADMIN_PASSWORD`. O servidor "Conexões Creators (só leitura)" já aparece.
  - Ele usa o usuário `painel_leitura` (senha `PANEL_DB_PASSWORD`).
  - Esse usuário vê todas as tabelas, mas não altera nada e não enxerga senhas.
- **Logs e reinício:** pelo Coolify, ou:
  ```bash
  docker compose -f vps/docker-compose.yml logs -f app
  ```

## Arquivos

| Arquivo | Para quê |
|---|---|
| `Dockerfile`, `../scripts/build-server.mjs` | imagem do app (site + API num processo) |
| `docker-compose.yml` | banco, app, backup, pgAdmin |
| `docker-compose.coolify.yml` | o mesmo, para o Coolify (senhas criadas por ele) |
| `docker-compose.caddy.yml`, `Caddyfile` | HTTPS sem painel |
| `db/00_compat.sql` | papéis e extensões no mesmo formato da Supabase |
| `db/01_schema.sql` | tabelas vazias (59), conferidas iguais às de produção em 09/12/2026 |
| `db/02_local_auth.sql` | tabelas do login e dos arquivos |
| `db/03_painel_leitura.sql` | usuário só-leitura do pgAdmin |
| `scripts/migrar.sh` | migração completa num comando |
| `scripts/exportar-supabase.sh`, `importar-na-vps.sh`, `copiar-arquivos.mjs`, `trocar-urls.sql`, `contagem.sql` | os passos da migração |
| `scripts/conferir-sobras.sh` | o que entrou na Supabase depois da cópia |
| `scripts/restaurar-backup.sh` | voltar um backup |
| `scripts/gerar-segredos.sh` | cria `vps/.env` com senhas novas |
| `vercel-redirecionar/` | Vercel só redirecionando para o novo domínio, na virada |
| `teste/` | "Supabase de mentira" e testes de ponta a ponta |
