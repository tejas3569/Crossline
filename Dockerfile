FROM node:22-alpine AS base
WORKDIR /app

# Install production dependencies only (ws + three; server only uses ws at runtime)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY server ./server
COPY shared ./shared

ENV NODE_ENV=production
ENV SERVE_STATIC=false
ENV PORT=3001

EXPOSE 3001
CMD ["node", "server/index.js"]
