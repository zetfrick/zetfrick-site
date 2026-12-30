// «Угадай карту»: по кусочку рисунка нужно выбрать имя из четырёх. Ошибка заканчивает серию.
window.GuessGame = ({ cards, pictures, memory, share }) => {
  const $ = (id) => document.getElementById(id);
  const dialog = $('game'), canvas = $('game-art'), answers = $('game-answers'), text = $('game-text');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const SIDE = canvas.width;
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  };
  const plural = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'карта' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'карты' : 'карт');
  // Имена вроде «Мужчина» есть у нескольких карт, поэтому в игру идут только неповторяющиеся
  const seen = new Map();
  cards.forEach(({ name }) => seen.set(name, (seen.get(name) || 0) + 1));
  const unique = cards.filter(({ name }) => seen.get(name) === 1);

  let queue = [], streak = 0, best = Number(memory.get('best')) || 0, turn = 0, card = null, image = null;

  function score() {
    $('game-streak').textContent = streak;
    $('game-best').textContent = best;
    $('game-record').textContent = best ? `Ваш рекорд: ${best} ${plural(best)} подряд` : '';
  }

  // Кусочек берётся из верхней части рисунка: внизу карты написано имя. Однотонные места пропускаются.
  function piece() {
    const size = Math.max(66, 124 - streak * 4);
    let top = null;
    for (let i = 0; i < 14; i++) {
      const x = 26 + Math.random() * (236 - size), y = 46 + Math.random() * (180 - size);
      ctx.drawImage(image, x, y, size, size, 0, 0, 32, 32);
      const { data } = ctx.getImageData(0, 0, 32, 32);
      let sum = 0, square = 0;
      for (let k = 0; k < data.length; k += 4) { const v = data[k] * 0.3 + data[k + 1] * 0.59 + data[k + 2] * 0.11; sum += v; square += v * v; }
      const detail = square / 1024 - (sum / 1024) ** 2;
      if (!top || detail > top.detail) top = { x, y, detail };
      if (detail > 1600) break;
    }
    ctx.clearRect(0, 0, SIDE, SIDE);
    ctx.drawImage(image, top.x, top.y, size, size, 0, 0, SIDE, SIDE);
  }
  function whole() {
    const w = SIDE * 2 / 3;
    ctx.clearRect(0, 0, SIDE, SIDE);
    ctx.drawImage(image, (SIDE - w) / 2, 0, w, SIDE);
  }

  async function next() {
    const mine = ++turn;
    card = queue.pop();
    if (!card) return finish(`Невероятно: вы узнали все ${streak} ${plural(streak)}!`);
    image = new Image();
    image.src = pictures.get(card.id);
    await image.decode().catch(() => {});
    if (mine !== turn) return;
    piece();
    text.textContent = 'Чья это карта?';
    const names = shuffle([card, ...shuffle(unique.filter((c) => c !== card)).slice(0, 3)]);
    answers.replaceChildren(...names.map((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn';
      button.textContent = option.name;
      button.addEventListener('click', () => answer(option, button));
      return button;
    }));
  }

  function answer(option, button) {
    const right = option === card, mine = turn;
    [...answers.children].forEach((b) => { b.disabled = true; if (b.textContent === card.name) b.classList.add('right'); });
    whole();
    if (right) {
      streak++;
      const record = streak > best;
      if (record) { best = streak; memory.set('best', String(best)); }
      score();
      text.textContent = 'Верно!';
      setTimeout(() => { if (mine === turn && dialog.open) next(); }, 1100);
      return;
    }
    button.classList.add('wrong');
    finish(`Это «${card.name}». ${streak ? `Узнано подряд: ${streak} ${plural(streak)}${streak === best ? ', это ваш рекорд!' : '.'}` : 'Бывает, попробуйте ещё раз.'}`);
  }

  function finish(message) {
    text.textContent = message;
    $('game-again').hidden = false;
    $('game-share').hidden = !streak;
  }

  function begin() {
    const ready = unique.filter(({ id }) => pictures.has(id));
    streak = 0;
    score();
    $('game-again').hidden = $('game-share').hidden = true;
    answers.replaceChildren();
    ctx.clearRect(0, 0, SIDE, SIDE);
    if (ready.length < unique.length / 2) { turn++; return finish('Карты ещё загружаются. Попробуйте через пару секунд.'); }
    queue = shuffle(ready);
    next();
  }

  $('game-open').addEventListener('click', () => { dialog.showModal(); begin(); });
  $('game-again').addEventListener('click', begin);
  $('game-share').addEventListener('click', () => share($('game-share'), `Угадай карту: у меня ${streak} ${plural(streak)} подряд!\n\nА сколько узнаете вы? https://zetfrick.bothost.tech/rozygrysh`));
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { turn++; });
  score();
};
