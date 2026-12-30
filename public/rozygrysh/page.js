(() => {
  const { N, WAVES, WAVE, DRAW_BEFORE, HOLD_BEFORE, layoutAt, finished } = window.Raffle;
  const CARDS = window.CARDS;
  const CHAIN = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971';
  const $ = (id) => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // Время берётся с сервера: часы на телефоне зрителя могут врать.
  const state = { year: Date.parse('2027-01-01T00:00:00+03:00'), end: Date.parse('2027-01-09T00:00:00+03:00'), round: 0, numbers: [] };
  let shift = Date.now() - performance.now();
  const now = () => performance.now() + shift;

  async function sync() {
    try {
      const sent = performance.now();
      const res = await fetch('/rozygrysh/state', { cache: 'no-store' });
      const got = await res.json();
      const back = performance.now();
      shift = got.now + (back - sent) / 2 - back;
      state.year = got.year; state.end = got.end; state.round = got.round;
      if (got.numbers.length > state.numbers.length) state.numbers = got.numbers;
    } catch { /* нет связи: остаются часы устройства */ }
  }

  // Если сервер сайта не достучался до drand, браузер спрашивает следующее число сам.
  async function askDrand() {
    const wave = state.numbers.length;
    if (!state.round || wave >= WAVES) return;
    try {
      const res = await fetch(`https://api.drand.sh/${CHAIN}/public/${state.round + wave * WAVE / 3000}`);
      const got = res.ok && await res.json();
      if (got && state.numbers.length === wave) state.numbers = [...state.numbers, got.randomness];
    } catch { /* повторим на следующем круге */ }
  }

  // Часовой пояс берётся из настроек устройства. Новый год у каждого наступает в его полночь,
  // а конец розыгрыша один для всех: 00:00 по Москве, рядом показано то же время по часам посетителя.
  const MOSCOW = -180;
  const newYear = () => state.year + (new Date(state.year).getTimezoneOffset() - MOSCOW) * 60000;
  if (new Date(state.end).getTimezoneOffset() !== MOSCOW) {
    const day = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long' }).format(state.end);
    const time = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' }).format(state.end);
    $('end-local').textContent = `У вас это ${day}, ${time}`;
  }

  // Таймеры
  const UNITS = [['день', 'дня', 'дней'], ['час', 'часа', 'часов'], ['минута', 'минуты', 'минут'], ['секунда', 'секунды', 'секунд']];
  const word = (n, [one, few, many]) => {
    const d = n % 10, h = n % 100;
    return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
  };
  function makeTimer(id, until, doneBalls, doneTitle, doneText) {
    const box = $(id);
    const balls = box.querySelector('.balls');
    const parts = UNITS.map(() => {
      const ball = document.createElement('div');
      ball.className = 'ball';
      ball.innerHTML = '<div class="glass"><span class="num"></span><span class="unit"></span></div>';
      balls.append(ball);
      return { ball, num: ball.querySelector('.num'), unit: ball.querySelector('.unit') };
    });
    return () => {
      const left = Math.max(0, Math.ceil((until() - now()) / 1000));
      box.classList.toggle('done', left === 0);
      if (left === 0) {
        // Время вышло: шары остаются, на них вместо цифр праздничная надпись.
        parts.forEach(({ num, unit }, i) => { if (num.textContent !== doneBalls[i]) { num.textContent = doneBalls[i]; unit.textContent = ''; } });
        box.querySelector('h2').textContent = doneTitle;
        box.querySelector('p').textContent = doneText();
        return;
      }
      [Math.floor(left / 86400), Math.floor(left / 3600) % 24, Math.floor(left / 60) % 60, left % 60].forEach((n, i) => {
        const text = i ? String(n).padStart(2, '0') : String(n);
        if (parts[i].num.textContent === text) return;
        // Шар, на котором сменилась цифра, чуть качается; секунды висят спокойно.
        if (parts[i].num.textContent && i < 3 && !calm.matches) {
          parts[i].ball.animate([{ rotate: '0deg' }, { rotate: '5deg' }, { rotate: '-3.5deg' }, { rotate: '1.5deg' }, { rotate: '0deg' }], { duration: 1800, easing: 'ease-in-out' });
        }
        parts[i].num.textContent = text;
        parts[i].unit.textContent = word(n, UNITS[i]);
      });
    };
  }
  const timers = [
    makeTimer('timer-year', newYear, ['2', '0', '2', '7'], 'С Новым 2027 годом!', () => 'Пусть год будет щедрым на редкие карты, верных друзей и добрые новости'),
    makeTimer('timer-end', () => state.end, ['🏆', '💎', '💎', '🏆'], 'Розыгрыш завершён', () => 'Спасибо, что были с нами! Пусть ваша карта принесёт удачу на весь год'),
  ];

  // Стол: места стоят, карты лежат поверх и перелетают между ними
  const felt = $('felt');
  const slots = Array.from({ length: N }, (_, i) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `<i></i><b>${i + 1}</b>`;
    felt.append(slot);
    return slot;
  });
  const cards = CARDS.map((card, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'playing';
    el.innerHTML = `<img width="288" height="432" alt="" draggable="false">`;
    el.addEventListener('click', () => openCard(i));
    felt.append(el);
    return el;
  });
  // Картинки карт приходят четырьмя пакетами: на сотню отдельных запросов хостинг отвечает отказом
  const pictures = new Map();
  async function loadPack(n, attempt = 0) {
    try {
      const res = await fetch(`/rozygrysh/cards-${n}.pack`);
      if (!res.ok) throw new Error(res.status);
      const data = await res.arrayBuffer();
      let at = 4 + new DataView(data).getUint32(0, true);
      for (const [id, size] of JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, at - 4)))) {
        pictures.set(Number(id), URL.createObjectURL(new Blob([new Uint8Array(data, at, size)], { type: 'image/webp' })));
        at += size;
      }
      CARDS.forEach(({ id }, i) => {
        const img = cards[i].firstChild;
        if (!img.src && pictures.has(id)) img.src = pictures.get(id);
      });
    } catch {
      setTimeout(loadPack, Math.min(15000, 1000 * 2 ** attempt) + Math.random() * 1000, n, attempt + 1);
    }
  }
  [0, 1, 2, 3].forEach((n) => loadPack(n));

  const placeOf = new Array(N).fill(-1);
  let spots = [];
  let layout = null;

  function measure() {
    const w = slots[0].firstChild.offsetWidth, h = slots[0].firstChild.offsetHeight;
    // Экран повернули или изменили: полёты по старым координатам отменяются, карты сразу ложатся на места
    if (spots.length) cards.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    spots = slots.map((s) => ({ x: s.offsetLeft, y: s.offsetTop }));
    cards.forEach((el, card) => {
      el.style.width = w + 'px'; el.style.height = h + 'px';
      if (placeOf[card] >= 0) put(card);
    });
  }
  const at = ({ x, y }, more = '') => `translate(${x}px,${y}px)${more}`;
  const put = (card) => { cards[card].style.transform = at(spots[placeOf[card]]); };

  function fly(card, from, to, duration, delay) {
    const el = cards[card];
    if (calm.matches) return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
    const dx = to.x - from.x, dy = to.y - from.y;
    const far = Math.hypot(dx, dy) || 1;
    // Дуга: карта поднимается, уходит в сторону от прямой и ложится, наклоняясь по ходу полёта.
    const bend = Math.min(110, 24 + far * 0.16);
    const tilt = Math.max(-14, Math.min(14, dx / 22)) || 6;
    const frames = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40, e = t * t * (3 - 2 * t), up = Math.sin(Math.PI * e);
      return { transform: at({ x: from.x + dx * e + (dy / far) * bend * up, y: from.y + dy * e - (Math.abs(dx) / far) * bend * up }, ` rotate(${tilt * up}deg) scale(${1 + 0.16 * up})`) };
    });
    el.classList.add('fly');
    const flight = el.animate(frames, { duration, delay, fill: 'backwards' });
    flight.onfinish = flight.oncancel = () => { if (el.getAnimations().length === 0) el.classList.remove('fly'); };
    return flight;
  }

  function deal(next) {
    const last = now() >= state.end - HOLD_BEFORE;
    let order = 0;
    next.forEach((card, place) => {
      const was = placeOf[card];
      if (was === place) return;
      placeOf[card] = place;
      put(card);
      cards[card].setAttribute('aria-label', `${CARDS[card].name}, место ${place + 1}`);
      if (was < 0 || document.hidden) return;
      cards[card].getAnimations().forEach((a) => a.cancel());
      fly(card, spots[was], spots[place], 3200, last ? 0 : Math.floor(order++ / 2) * 250);
    });
    layout = next;
    describePlaces();
  }

  // Память браузера: карта дня и любимая карта. В закрытом режиме она может быть недоступна.
  const memory = {
    get: (key) => { try { return localStorage.getItem('raffle-' + key); } catch { return null; } },
    set: (key, value) => { try { if (value === null) localStorage.removeItem('raffle-' + key); else localStorage.setItem('raffle-' + key, value); } catch { /* останется до закрытия страницы */ } },
  };
  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

  // Любимая карта: подсвечена на столе, над столом написано, где она лежит
  const favHint = $('fav-text').textContent;
  let fav = CARDS[memory.get('fav') ?? -1] ? Number(memory.get('fav')) : -1;
  function showFav() {
    cards.forEach((el, i) => el.classList.toggle('fav', i === fav));
    $('fav-show').hidden = fav < 0;
    describeFav();
  }
  function describeFav() {
    const over = ended();
    if (shown >= 0) setText($('fav-set'), shown === fav ? 'Больше не любимая' : 'Сделать любимой');
    if (fav < 0) return setText($('fav-text'), over ? 'Нажмите на карту, чтобы рассмотреть её.' : favHint);
    const name = `Ваша любимая карта «${CARDS[fav].name}»`;
    setText($('fav-text'), over ? `${name} замерла на месте ${placeOf[fav] + 1}.` : `${name} сейчас на месте ${placeOf[fav] + 1}.`);
  }
  $('fav-set').addEventListener('click', () => {
    fav = shown === fav ? -1 : shown;
    memory.set('fav', fav < 0 ? null : String(fav));
    showFav();
    $('card').close();
  });
  $('fav-show').addEventListener('click', () => slots[placeOf[fav]].scrollIntoView({ block: 'center' }));

  // На телефоне открывается меню отправки, на компьютере текст копируется
  async function share(button, message) {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return navigator.share({ text: message }).catch(() => {});
    button.textContent = await navigator.clipboard.writeText(message).then(() => 'Текст скопирован', () => 'Не удалось скопировать');
    setTimeout(() => { button.textContent = 'Поделиться'; }, 2500);
  }

  // Карта дня: у каждого посетителя свой порядок карт и предсказаний, новая открывается в его полночь
  function dayCard() {
    let seed = Number(memory.get('visitor'));
    if (!seed) { seed = 1 + Math.floor(Math.random() * 1e9); memory.set('visitor', String(seed)); }
    const shuffled = (length, salt) => {
      let a = seed + salt;
      const random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const list = Array.from({ length }, (_, i) => i);
      for (let i = length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
      return list;
    };
    const cardOrder = shuffled(CARDS.length, 1), textOrder = shuffled(window.PREDICTIONS.length, 2);
    let opened = Number(memory.get('day')) || 0, drawn = null;
    const today = () => { const d = new Date(now()); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
    const pick = (day) => ({ card: CARDS[cardOrder[day % cardOrder.length]], text: window.PREDICTIONS[textOrder[day % textOrder.length]] });
    const start = $('day-text').textContent;
    const image = () => {
      if (drawn !== opened || opened !== today()) return;
      const { card } = pick(opened);
      const src = pictures.get(card.id);
      if (src && $('day-img').src !== src) $('day-img').src = src;
      $('day-flip').classList.toggle('open', Boolean(src));
    };
    const draw = () => {
      const day = today(), open = opened === day;
      if (drawn !== (open ? day : -1)) {
        drawn = open ? day : -1;
        $('day-open').hidden = open;
        $('day-share').hidden = $('day-next').hidden = !open;
        if (open) {
          const { card, text } = pick(day);
          const name = document.createElement('b');
          name.textContent = card.name;
          $('day-text').replaceChildren(name, text);
          $('day-img').alt = card.name;
        } else {
          $('day-flip').classList.remove('open');
          $('day-text').textContent = start;
          $('day-img').alt = '';
        }
      }
      if (!open) return;
      image();
      const d = new Date(now());
      const left = Math.ceil((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 60000);
      setText($('day-next'), `Новая карта через ${left >= 60 ? `${Math.floor(left / 60)}\u00a0ч\u00a0` : ''}${left % 60}\u00a0мин`);
    };
    $('day-open').addEventListener('click', () => {
      opened = today();
      memory.set('day', String(opened));
      draw();
      $('day-share').focus({ preventScroll: true });
    });
    $('day-share').addEventListener('click', () => {
      const { card, text } = pick(opened);
      share($('day-share'), `Моя карта дня: «${card.name}»\n${text}\n\nА что выпало вам? https://zetfrick.bothost.tech/rozygrysh`);
    });
    draw();
    setInterval(draw, 1000);
  }

  // Поиск места и карта крупно
  let shown = -1, found = -1;
  const ended = () => finished(now(), state.end, state.numbers);
  function describePlaces() {
    describeFav();
    if (shown >= 0) $('card-place').textContent = `${ended() ? 'Осталась на месте' : 'Сейчас на месте'} ${placeOf[shown] + 1}`;
  }
  function openCard(card) {
    shown = card;
    const { id, name, title, rank } = CARDS[card];
    $('card-img').src = pictures.get(id) || `/rozygrysh/${id}.webp`;
    $('card-name').textContent = name;
    $('card-title').textContent = `${title}, ранг ${rank}`;
    describePlaces();
    $('card').showModal();
  }
  $('card').addEventListener('close', () => { shown = -1; });
  $('card').addEventListener('click', (e) => { if (e.target === $('card')) $('card').close(); });
  $('find').addEventListener('submit', (e) => {
    e.preventDefault();
    if (found >= 0) slots[found].classList.remove('found');
    found = Number($('place').value) - 1;
    slots[found].classList.add('found');
    slots[found].scrollIntoView({ block: 'center' });
    $('place').blur();
  });

  const status = (text) => { if ($('status').textContent !== text) $('status').textContent = text; };
  let lastAsk = 0;

  // Салют в Новый год и в конце розыгрыша. Кто открыл страницу в первый час после, увидит короткий.
  const partied = { year: false, end: false };
  function party(what, moment, t) {
    if (partied[what] || t < moment) return;
    partied[what] = true;
    if (t - moment < 60000) window.Party.start(25);
    else if (t - moment < 3600000) window.Party.start(8);
  }
  function tick() {
    const t = now();
    timers.forEach((draw) => draw());
    // Сколько чисел уже должно быть опубликовано; недостающие спрашиваем раз в 0,7 с.
    const due = Math.min(WAVES, Math.floor((t - (state.end - DRAW_BEFORE)) / WAVE) + 1);
    if (state.numbers.length < due && t - lastAsk > 700) {
      lastAsk = t;
      sync();
      if (t - (state.end - DRAW_BEFORE + state.numbers.length * WAVE) > 1500) askDrand();
    }
    const next = layoutAt(t, state.end, state.numbers);
    if (!layout || next.some((card, place) => card !== layout[place])) deal(next);
    else describePlaces();
    party('year', newYear(), t);
    if (ended()) party('end', state.end, t);
    status(ended() ? 'Карты замерли, это окончательный расклад'
      : t >= state.end - HOLD_BEFORE ? 'Последняя раздача' : 'Карты меняются местами');
  }

  // Снег
  function snow() {
    const canvas = $('snow'), ctx = canvas.getContext('2d');
    let w, h, flakes, last = 0;
    const size = () => {
      const dpr = Math.min(2, devicePixelRatio || 1);
      w = innerWidth; h = innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      flakes = Array.from({ length: Math.min(90, Math.round(w / 13)) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.6, p: Math.random() * 6 }));
    };
    const frame = (t) => {
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#fff6e6';
      for (const f of flakes) {
        f.y += (14 + f.r * 15) * dt; f.p += dt;
        if (f.y > h + 5) { f.y = -5; f.x = Math.random() * w; }
        ctx.globalAlpha = 0.25 + f.r * 0.15;
        ctx.beginPath();
        ctx.arc(f.x + Math.sin(f.p) * 12, f.y, f.r, 0, 7);
        ctx.fill();
      }
      if (!calm.matches) requestAnimationFrame(frame);
    };
    size();
    addEventListener('resize', () => { if (innerWidth !== w) size(); });
    requestAnimationFrame(frame);
  }

  // Дед Мороз вылезает из трубы то слева, то справа, говорит пожелание и прячется
  const WISHES = [
    'С наступающим! Пусть удача сядет рядом с вами',
    'Пусть из каждого пака падает то, о чём мечтали',
    'Здоровья вам и вашим близким!',
    'Пусть в доме будет тепло, а на столе мандарины',
    'Желаю года, в котором всё получается',
    'Пусть исполнится то желание, о котором вы молчите',
    'Верных друзей и честных обменов!',
    'Пусть новая глава выйдет раньше, чем вы ждёте',
    'Улыбайтесь чаще, вам очень идёт',
    'Пусть плохое останется в старом году',
  ];
  const CAUGHT = ['Лови снежок!', 'Хо-хо-хо!', 'Ой, щекотно!', 'Вы меня поймали!', 'Снежков хватит на всех', 'Осторожно, я в ударе!'];
  // Снежок летит в экран, расплющивается и сползает
  function snowball(from) {
    const x = innerWidth * (0.3 + Math.random() * 0.4), y = innerHeight * (0.25 + Math.random() * 0.3);
    const ball = document.createElement('div');
    ball.className = 'snowball';
    ball.style.left = from.x + 'px'; ball.style.top = from.y + 'px';
    document.body.append(ball);
    const dx = x - from.x, dy = y - from.y;
    ball.animate([{ transform: 'none' }, { transform: `translate(${dx * 0.55}px,${dy * 0.55 - 90}px) scale(1.8)`, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(4.6)` }], { duration: 620, easing: 'ease-in' }).onfinish = () => {
      ball.remove();
      const points = Array.from({ length: 26 }, (_, i) => { const a = (i + Math.random() * 0.5) / 26 * Math.PI * 2, r = i % 2 ? 48 + Math.random() * 24 : 74 + Math.random() * 62; return [140 + Math.cos(a) * r, 140 + Math.sin(a) * r]; });
      const mid = ([a, b], [c, d]) => `${((a + c) / 2).toFixed(1)} ${((b + d) / 2).toFixed(1)}`;
      const path = points.map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p, points[(i + 1) % 26])}`).join('');
      const drops = Array.from({ length: 14 }, () => { const a = Math.random() * 6.28, r = 92 + Math.random() * 42; return `<circle cx="${140 + Math.cos(a) * r}" cy="${140 + Math.sin(a) * r}" r="${3 + Math.random() * 6}"/>`; }).join('');
      const lumps = Array.from({ length: 11 }, () => { const a = Math.random() * 6.28, r = Math.random() * 46, x = 140 + Math.cos(a) * r, y = 140 + Math.sin(a) * r, d = 7 + Math.random() * 11; return `<circle cx="${x + 2}" cy="${y + 3}" r="${d}" fill="#d3e0ed"/><circle cx="${x}" cy="${y}" r="${d}" fill="#fff"/>`; }).join('');
      const splat = document.createElement('div');
      splat.className = 'splat';
      splat.style.left = x + 'px'; splat.style.top = y + 'px';
      splat.innerHTML = `<svg viewBox="0 0 280 280" fill="#f4f9ff"><path d="M${mid(points[25], points[0])}${path}Z"/>${drops}${lumps}</svg>`;
      document.body.append(splat);
      splat.animate([{ transform: 'scale(.55)' }, { transform: 'scale(1.06)', offset: 0.06 }, { transform: 'none', offset: 0.12 }, { transform: 'none', opacity: 1, offset: 0.45 }, { transform: 'translateY(90px) scaleY(1.15)', opacity: 0 }], { duration: 2200, easing: 'ease-out' }).onfinish = () => splat.remove();
    };
  }
  function frost() {
    const el = $('frost');
    let taps = 0;
    $('frost-art').addEventListener('click', () => {
      if (!el.classList.contains('here')) return;
      const box = $('frost-art').getBoundingClientRect(), from = { x: box.left + box.width / 2, y: box.top + box.height * 0.45 };
      $('wish').textContent = CAUGHT[taps % CAUGHT.length];
      if (taps++ % 2) window.Party.pop(from.x, box.top); else snowball(from);
    });
    let art = null, left = false, wish = Math.floor(Math.random() * WISHES.length);
    const visit = () => {
      if (art && !document.hidden && !calm.matches) {
        // Вверху страницы на широком экране слева кнопки, поэтому там он выходит справа
        left = !left && !(innerWidth > 760 && scrollY < 500);
        el.classList.toggle('left', left);
        // «С наступающим» говорим только до Нового года
        if (wish === 0 && now() >= newYear()) wish = 1;
        $('wish').textContent = WISHES[wish];
        wish = (wish + 1) % WISHES.length;
        art.setDirection(1);
        art.goToAndPlay(0, true);
        el.classList.add('on', 'here');
        // Прячется обратно в трубу: та же анимация задом наперёд
        setTimeout(() => {
          el.classList.remove('here');
          art.setDirection(-1);
          art.play();
        }, 10000);
        setTimeout(() => el.classList.remove('on'), 13000);
      }
      setTimeout(visit, 40000 + Math.random() * 30000);
    };
    // Рисунок и проигрыватель грузятся после самой страницы, чтобы не задерживать карты
    const load = () => {
      const script = document.createElement('script');
      script.src = '/rozygrysh/lottie.js';
      script.onload = () => {
        const player = window.lottie.loadAnimation({
          container: $('frost-art'), path: '/rozygrysh/frost.json', autoplay: false, loop: false,
          rendererSettings: { viewBoxSize: '74 28 150 229' },
        });
        player.addEventListener('DOMLoaded', () => {
          // Слои снизу вверх: тень, руки, лицо, глаз, глаз, шапка, труба, снег. Голову и глаза оживляет CSS.
          const wrap = (name, items) => {
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('class', name);
            items[0].before(g);
            g.append(...items);
          };
          const layers = [...$('frost-art').querySelector('svg > g').children];
          wrap('nod', layers.slice(2, 6));
          wrap('blink', layers.slice(3, 5));
          art = player;
        });
      };
      document.head.append(script);
    };
    if (!calm.matches) setTimeout(load, 2500);
    setTimeout(visit, 7000);
  }

  // Музыка: включается только кнопкой, файл грузится при первом включении
  function music() {
    const button = $('music');
    const song = new Audio();
    song.preload = 'none';
    song.loop = true;
    song.volume = 0.6;
    song.src = '/rozygrysh/music.mp3';
    let on = false;
    const show = () => {
      button.setAttribute('aria-pressed', on);
      button.title = on ? 'Выключить музыку' : 'Включить музыку';
    };
    const play = () => song.play().catch((e) => {
      if (e.name !== 'AbortError') { on = false; show(); }
    });
    button.addEventListener('click', () => {
      on = !on;
      show();
      if (on) play(); else song.pause();
    });
    // Страницу свернули: музыка замолкает, вернулись: продолжается
    document.addEventListener('visibilitychange', () => {
      if (!on) return;
      if (document.hidden) song.pause(); else play();
    });
  }

  measure();
  new ResizeObserver(measure).observe(felt);
  snow();
  frost();
  music();
  sync().then(() => {
    tick();
    showFav();
    dayCard();
    window.GuessGame({ cards: CARDS, pictures, memory, share });
    setInterval(tick, 200);
    setInterval(sync, 5 * 60000);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
})();
