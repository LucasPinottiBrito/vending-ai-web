FROM node:20-alpine

WORKDIR /app

ENV NODE_ENV=production

COPY package*.json ./
RUN --mount=type=cache,id=vending-ai-backend-npm,target=/root/.npm \
    npm ci --prefer-offline --omit=dev --no-audit --no-fund \
    && node -e "require('express'); require('mysql2/promise'); require('stripe')"

COPY src ./src
RUN mkdir -p src/uploads/products

EXPOSE 4000

CMD ["npm", "start"]
