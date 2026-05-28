FROM node:20-bookworm-slim

WORKDIR /app

COPY package.json .npmrc ./
RUN npm install --include=dev --no-audit --fund=false --loglevel=verbose

COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev"]
