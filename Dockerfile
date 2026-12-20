# Сборка сайта для собственного сервера (Timeweb Cloud Apps).
# Сайт — TanStack Start с серверной частью, поэтому в контейнере работает Node, а не статический nginx.

FROM node:24-slim AS build
WORKDIR /app
ENV NODE_OPTIONS=--max-old-space-size=4096
RUN npm install -g bun@1.4.5

COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile

COPY . .

# Браузер посетителя должен обращаться к Supabase только через наш адрес:
# прямой *.supabase.co нестабилен у российских провайдеров.
ARG PUBLIC_SUPABASE_URL=https://api.prosetskaya.pro
RUN sed -i -E "s#https://[a-z0-9]+\.supabase\.co#${PUBLIC_SUPABASE_URL}#" src/integrations/supabase/client.ts \
 && grep -q "${PUBLIC_SUPABASE_URL}" src/integrations/supabase/client.ts

# node-server: обычный сервер Node вместо сборки под Cloudflare.
RUN NITRO_PRESET=node-server bun run build

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
COPY --from=build /app/.output ./.output
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:3000/rules').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", ".output/server/index.mjs"]
