# Сайт приложений Zetfrick

Адрес: https://zetfrick.bothost.tech

Одностраничный сайт со всеми приложениями и играми. В корне лежит `app-ads.txt`
для рекламных сетей: https://zetfrick.bothost.tech/app-ads.txt

Политика конфиденциальности «Электробезопасности»: https://zetfrick.bothost.tech/privacy (`public/privacy.html`).
Тот же текст лежит в `ElectroBezopasnost/tools/store-docs/publish.js`, менять нужно в обоих местах.

Политика конфиденциальности «Элементарно!»: https://zetfrick.bothost.tech/privacy-elementarno (`public/privacy-elementarno.html`).

Политика конфиденциальности «Лабиринты»: https://zetfrick.bothost.tech/privacy-mazes (`public/privacy-mazes.html`, собирается из `MazeInfinity/tools/store_texts.py`).
Тот же текст лежит в `Elementarno/store/PUBLISH.docx`, менять нужно в обоих местах.

## Новогодний розыгрыш

Страница https://zetfrick.bothost.tech/rozygrysh, с главной на неё ссылок нет, вход по прямой ссылке.
Всё лежит в `public/rozygrysh/`, время и случайное число отдаёт `raffle.js` по адресу `/rozygrysh/state`.

- Карты: `cards.js` (100 штук из колод 850662 и 843724), картинки `<id>.webp`.
- Картинки карт сервер отдаёт четырьмя пакетами `cards-N.pack`: Bothost отвечает 429, если запросов больше 80 сразу.
- Связь хостинга с drand видна в `/rozygrysh/state`: `"drand": true`.
- Расклад считает `logic.js`, он одинаковый у всех зрителей и зависит только от времени.
- Последняя раздача идёт 8 волнами, у каждой своё случайное число из drand. В 00:00 карты замирают.
  Менять `logic.js` и порядок карт после этого нельзя: изменится итог.
- Дед Мороз: `frost.json` (Tom, LottieFiles, Lottie Simple License), проигрыватель `lottie.js` (lottie-web 5.12.2, MIT).
- «Карта дня» (предсказания в `day.js`) и «Любимая карта» хранятся в браузере посетителя и на итог не влияют.
- Игра «Угадай карту» лежит в `game.js`, рекорд тоже хранится в браузере.
- Музыка: `music.mp3` (Kevin MacLeod, CC BY 4.0). Строку с автором внизу страницы убирать нельзя, это условие лицензии.
- Проверка финала на своём компьютере: `RAFFLE_END` и `RAFFLE_YEAR` задают время окончания и Нового года.

## Файлы

- `index.js` — сервер на Node.js без зависимостей, порт 3000 (или из `PORT`);
- `public/index.html` — главная, `public/style.css` — общее оформление главной и политик;
- `public/*-screen-N.webp` — снимки экрана без подписей, 540×810, рамку телефона рисует CSS;
- `public/rubik.woff2` — шрифт Rubik (лицензия OFL), только латиница и кириллица.

Ссылка на политику стоит в разделе своего приложения, под кнопкой RuStore. Адреса `/privacy` и
`/privacy-elementarno` указаны в карточках магазина, менять их нельзя.

Запуск на своём компьютере: `node index.js`, затем открыть http://localhost:3000

## Как обновить

1. Заменить файл в `public/` (новый `app-ads.txt` скачивается в кабинете Яндекса).
2. Отправить изменения в репозиторий github.com/zetfrick/zetfrick-site.
3. На bothost.ru пересобрать проект «Сайт приложений».

В настройках проекта на Bothost включено «Использовать собственный Dockerfile»: без него платформа
запускает на порту 3000 свою заглушку, и сайт падает.

В форме Bothost токен бота обязателен, поэтому там стоит заглушка `site-without-bot`: сайту токен не нужен.
