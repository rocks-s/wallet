FROM node:24-alpine

RUN apk add --no-cache make openssl
WORKDIR /app

COPY . .
RUN npm ci
RUN npm run build

EXPOSE 3917

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main"]
