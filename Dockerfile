# Свой Dockerfile нужен потому, что в стандартном Bothost рядом с сайтом запускает
# сервер-заглушку на том же порту 3000, и сайт падает с EADDRINUSE.
FROM node:20-alpine
WORKDIR /app
COPY . .
ENV PORT=3000
EXPOSE 3000
CMD ["node", "index.js"]
