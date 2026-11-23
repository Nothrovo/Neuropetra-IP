FROM node:18-alpine

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --ignore-scripts
COPY server.js ./

USER node
EXPOSE 8899
CMD ["node", "server.js"]
