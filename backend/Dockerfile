FROM node:20-alpine
WORKDIR /app

# Install wait-for-it dependency
RUN apk add --no-cache bash

COPY package*.json ./
RUN npm install --omit=dev

COPY src ./src

# Uploads klasörünü oluştur (volume mount edilmeden önce)
RUN mkdir -p uploads

EXPOSE 3000
CMD ["node", "src/index.js"]
