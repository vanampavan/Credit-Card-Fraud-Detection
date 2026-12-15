FROM node:24-bookworm-slim

ENV NODE_ENV=production     PYTHONUNBUFFERED=1     BASE_PATH=/

RUN apt-get update && apt-get install -y --no-install-recommends     python3 python3-venv ca-certificates     && rm -rf /var/lib/apt/lists/*

RUN python3 -m venv /opt/venv     && /opt/venv/bin/pip install --no-cache-dir --upgrade pip     && /opt/venv/bin/pip install --no-cache-dir numpy scikit-learn

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@10.8.0 --activate

COPY . .

RUN pnpm install --frozen-lockfile     && BASE_PATH=/ PORT=10000 pnpm --filter @workspace/api-server run build     && BASE_PATH=/ PORT=10000 pnpm --filter @workspace/fraud-detection run build

ENV PATH="/opt/venv/bin:$PATH"     PYTHON_EXECUTABLE=/opt/venv/bin/python

EXPOSE 10000
CMD ["node", "--enable-source-maps", "artifacts/api-server/dist/index.mjs"]
