FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/LICENSE /app/LICENSE-SCOPE.md /app/THIRD_PARTY_NOTICES.md ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
ARG IMICALL_REVISION
ENV IMICALL_REVISION=${IMICALL_REVISION}
ENV PORT=8080 NODE_ENV=production
USER node
EXPOSE 8080
CMD ["node", "server/signaling.js"]
