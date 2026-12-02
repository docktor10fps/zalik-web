# Stage 1: Node builds the Vue app into static files (dist/)
FROM node:24-alpine AS build

WORKDIR /app

# dependencies first: this layer is reused until package*.json change, so code edits rebuild fast
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Vite bakes the API address into the bundle, so it is a build argument, not a runtime setting
ARG VITE_API_URL=http://localhost:8200/api
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# Stage 2: only nginx and the built files go into the final image; Node stays behind
FROM nginx:alpine

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
