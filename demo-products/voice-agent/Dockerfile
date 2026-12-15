# n.abl's demo service: the AI receptionist and the CRM demo. Node runs the
# server's TypeScript directly (type stripping); only the two React apps have
# a build step. Built from demo-products/, the folder that holds both:
#
#   docker build -f voice-agent/Dockerfile .

FROM node:22-slim AS web
WORKDIR /app
COPY voice-agent/package.json voice-agent/package-lock.json ./voice-agent/
COPY crm/package.json crm/package-lock.json ./crm/
RUN cd voice-agent && npm ci && cd ../crm && npm ci
# Each app shares code with the server: the floor plan's layout and the builder's
# types; the CRM's data, settings and website reader.
COPY voice-agent/src ./voice-agent/src
COPY voice-agent/web ./voice-agent/web
COPY crm/src ./crm/src
COPY crm/web ./crm/web
RUN cd voice-agent && npm run build && cd ../crm && npm run build

FROM node:22-slim
WORKDIR /app/voice-agent
ENV NODE_ENV=production \
    PORT=8787 \
    CHROME_PATH=/usr/bin/chromium

# Chromium for the website scouts' one render of a prospect's home page
# (colours, fonts, logo). Without it the scouts read stylesheets instead.
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-liberation ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY voice-agent/package.json voice-agent/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# The CRM code the server runs needs only playwright-core, the same version as
# the server's, so it shares the server's packages.
COPY crm/package.json /app/crm/package.json
COPY crm/src /app/crm/src
RUN ln -s /app/voice-agent/node_modules /app/crm/node_modules

COPY voice-agent/src ./src
COPY voice-agent/fixtures ./fixtures
COPY --from=web /app/voice-agent/web/dist ./web/dist
COPY --from=web /app/crm/web/dist /app/crm/web/dist

USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://localhost:'+process.env.PORT+'/demo/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server/main.ts"]
