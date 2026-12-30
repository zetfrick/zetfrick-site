// Расклад карт по местам. Чистые функции: одинаковое время даёт одинаковый расклад у всех зрителей.
// Расклад — массив из 100 номеров карт: layout[место] = карта. Он меняется только обменом двух мест,
// поэтому карта не может оказаться на двух местах сразу.
(function (root) {
  const N = 100;
  const ROUND = 100000, STEP = 4000, PER_STEP = 4;  // обычное движение: каждые 4 с меняются до 4 пар (25 шагов по 4 — все 100 мест)
  // Последняя раздача: 8 волн через 6 с. У каждой волны своё случайное число, и появляется оно
  // только перед самым взлётом карт, поэтому посчитать итог раньше нельзя: чисел ещё нет.
  const WAVES = 8, WAVE = 6000, PER_WAVE = 13;
  const DRAW_BEFORE = WAVES * WAVE;                 // первое число — за 48 с до конца, последнее — за 6 с
  const TAKEOFF = 2000;                             // от появления числа до взлёта карт
  const HOLD_BEFORE = DRAW_BEFORE + 3000;           // обычное движение останавливается чуть раньше

  // Генератор sfc32, 128 бит состояния из строки (cyrb128).
  function random(text) {
    let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (let i = 0; i < text.length; i++) {
      const k = text.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
    h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
    h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    let a = h1 | 0, b = h2 | 0, c = h3 | 0, d = h4 | 0;
    const next = () => {
      const t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
    for (let i = 0; i < 16; i++) next();
    return next;
  }

  function shuffle(text) {
    const next = random(text);
    const list = Array.from({ length: N }, (_, i) => i);
    for (let i = N - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  // Часть пути от расклада from к раскладу to: первые count мест (в порядке order) уже получили свою карту.
  function between(from, to, order, count) {
    const now = from.slice();
    const at = [];
    now.forEach((card, place) => { at[card] = place; });
    for (const place of order.slice(0, count)) {
      const card = now[place], want = to[place];
      if (card === want) continue;
      const other = at[want];
      now[place] = want; now[other] = card;
      at[want] = place; at[card] = other;
    }
    return now;
  }

  function moving(time) {
    const round = Math.floor(time / ROUND);
    const step = Math.floor((time - round * ROUND) / STEP) + 1;
    return between(shuffle('round:' + round), shuffle('round:' + (round + 1)), shuffle('order:' + round), step * PER_STEP);
  }

  // Тасование Фишера — Йетса, разбитое на волны: каждое место получает карту наугад из ещё не разложенных.
  function finale(held, numbers, waves) {
    const now = held.slice();
    const order = shuffle('order:final');
    let i = 0;
    for (let k = 0; k < waves; k++) {
      const next = random('wave:' + k + ':' + numbers[k]);
      for (let n = 0; n < PER_WAVE && i < N - 1; n++, i++) {
        const a = order[i], b = order[i + Math.floor(next() * (N - i))];
        [now[a], now[b]] = [now[b], now[a]];
      }
    }
    return now;
  }

  // numbers — уже опубликованные числа по порядку волн
  function layoutAt(time, end, numbers) {
    const hold = end - HOLD_BEFORE;
    if (time < hold) return moving(time);
    const due = Math.floor((time - (end - DRAW_BEFORE + TAKEOFF)) / WAVE) + 1;
    return finale(moving(hold - 1), numbers, Math.max(0, Math.min(due, WAVES, numbers.length)));
  }

  const finished = (time, end, numbers) => time >= end && numbers.length === WAVES;

  const api = { N, WAVES, WAVE, DRAW_BEFORE, HOLD_BEFORE, layoutAt, finished };
  if (typeof module === 'object') module.exports = api; else root.Raffle = api;
})(this);
