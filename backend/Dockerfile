FROM node:20-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:20-slim AS runner
# Install python3 and build-essential for better-sqlite3 compilation
RUN apt-get update && apt-get install -y python3 build-essential && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY --from=builder /app/dist ./dist
RUN mkdir -p /data

EXPOSE 4000
ENV PORT=4000
ENV NODE_ENV=production
ENV DATASYNCHUB_DB_PATH=/data/datasynchub.db

# Run the backend server
CMD ["node", "dist/index.js"]
