FROM node:22-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
ENV HOST=0.0.0.0
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --legacy-peer-deps && npm install --no-save tsx
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/server ./server
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/src/utils ./src/utils
COPY --from=builder /app/src/data ./src/data
COPY --from=builder /app/src/types ./src/types
EXPOSE 8080
CMD ["npx", "tsx", "server.ts"]
