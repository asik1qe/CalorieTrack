FROM node:20-bookworm-slim

WORKDIR /app

COPY package.json .npmrc ./
RUN npm install --include=dev --no-audit --fund=false --loglevel=verbose

COPY tsconfig.json ./
COPY src ./src

EXPOSE 4000

CMD ["npm", "run", "start"]
