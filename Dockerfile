FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
FROM nginx:alpine AS frontend
COPY --from=build /app/dist/web /usr/share/nginx/html
COPY ops/frontend.conf /etc/nginx/conf.d/default.conf
FROM node:24-alpine AS backend
WORKDIR /app
ENV NODE_ENV=production PORT=3000
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY db/migrations ./db/migrations
USER node
EXPOSE 3000
CMD ["node","dist/server/apps/server/production.js"]
