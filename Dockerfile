# ---- Build: hasilkan file statis (dist) ----
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Base URL API saat build; default relatif (/api/v1) → diproxy nginx container ke BACKEND_URL
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

# ---- Serve: nginx menyajikan SPA di port 5173 + proxy /api ke backend ----
FROM nginx:1.27-alpine
# Tujuan proxy /api (bisa diganti lewat environment di docker-compose)
ENV BACKEND_URL=https://pancious-be.cranium.id
COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 5173
