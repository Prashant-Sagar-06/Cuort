FROM node:22-alpine AS build

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./
ARG VITE_API_BASE_URL=http://localhost:8000/api/v1
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
RUN npm run build

# Serve using Python HTTP server (simpler than nginx for local dev)
FROM python:3.12-alpine
WORKDIR /app
COPY --from=build /app/frontend/dist ./dist
EXPOSE 80
CMD ["python", "-m", "http.server", "80", "--directory", "/app/dist"]

