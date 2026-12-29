# Сайт приложений Zetfrick

Адрес: https://zetfrick.bothost.tech

Одностраничный сайт со всеми приложениями и играми. В корне лежит `app-ads.txt`
для рекламных сетей: https://zetfrick.bothost.tech/app-ads.txt

Политика конфиденциальности «Электробезопасности»: https://zetfrick.bothost.tech/privacy (`public/privacy.html`).
Тот же текст лежит в `ElectroBezopasnost/tools/store-docs/publish.js`, менять нужно в обоих местах.

Политика конфиденциальности «Элементарно!»: https://zetfrick.bothost.tech/privacy-elementarno (`public/privacy-elementarno.html`).
Тот же текст лежит в `Elementarno/store/PUBLISH.docx`, менять нужно в обоих местах.

- `index.js` — сервер на Node.js без зависимостей, порт 3000 (или из `PORT`);
- `public/` — страница, картинки и `app-ads.txt`.

Запуск на своём компьютере: `node index.js`, затем открыть http://localhost:3000

## Как обновить

1. Заменить файл в `public/` (новый `app-ads.txt` скачивается в кабинете Яндекса).
2. Отправить изменения в репозиторий github.com/zetfrick/zetfrick-site.
3. На bothost.ru пересобрать проект «Сайт приложений».

В настройках проекта на Bothost включено «Использовать собственный Dockerfile»: без него платформа
запускает на порту 3000 свою заглушку, и сайт падает.

В форме Bothost токен бота обязателен, поэтому там стоит заглушка `site-without-bot`: сайту токен не нужен.
