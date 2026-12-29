# Сайт приложений Zetfrick

Адрес: https://zetfrick.bothost.tech

Одностраничный сайт со всеми приложениями и играми. В корне лежит `app-ads.txt`
для рекламных сетей: https://zetfrick.bothost.tech/app-ads.txt

- `index.js` — сервер на Node.js без зависимостей, порт 3000 (или из `PORT`);
- `public/` — страница, картинки и `app-ads.txt`.

Запуск на своём компьютере: `node index.js`, затем открыть http://localhost:3000

## Как обновить

1. Заменить файл в `public/` (новый `app-ads.txt` скачивается в кабинете Яндекса).
2. Отправить изменения в репозиторий github.com/zetfrick/zetfrick-site.
3. На bothost.ru пересобрать проект «Сайт приложений».

В форме Bothost токен бота обязателен, поэтому там стоит заглушка `site-without-bot`: сайту токен не нужен.
