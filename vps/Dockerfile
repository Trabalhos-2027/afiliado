# Conexões Creators na VPS: um contêiner com o site e a API (Node 22).
# Build a partir da raiz do repositório:  docker build -f vps/Dockerfile -t conexoes-app .
# As variáveis VITE_* entram no site na hora do build (build args).

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# o site precisa saber, na montagem, o endereço do login (o próprio domínio)
ARG VITE_AUTH_PROVIDER=local
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ENV VITE_AUTH_PROVIDER=$VITE_AUTH_PROVIDER \
    VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
RUN npm run build && node scripts/build-server.mjs

FROM node:22-bookworm-slim AS run
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    UPLOADS_DIR=/data/uploads
# o servidor importa o vite só para o modo de desenvolvimento; por isso as dependências ficam completas
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/dist/public ./dist/public
COPY --from=build /app/build ./build
COPY --from=build /app/vps/scripts ./vps/scripts
COPY --from=build /app/vps/db ./vps/db
RUN mkdir -p /data/uploads && chown -R node:node /data /app
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/trpc/system.health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "build/server.mjs"]
