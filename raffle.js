// Розыгрыш: точное время и случайные числа для последней раздачи, по одному на волну.
// Числа даёт публичная сеть drand (цепочка quicknet, раунд каждые 3 секунды). До публикации их не знает никто,
// а после перезапуска сервер получит те же самые числа.
const crypto = require('crypto');
const { DRAW_BEFORE, WAVES, WAVE } = require('./public/rozygrysh/logic.js');

// RAFFLE_YEAR и RAFFLE_END нужны только для проверки на своём компьютере.
const YEAR = Date.parse(process.env.RAFFLE_YEAR || '2027-01-01T00:00:00+03:00');
const END = Date.parse(process.env.RAFFLE_END || '2027-01-11T00:00:00+03:00');

const CHAIN = '52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971';
const GENESIS = 1692803367000;
const PERIOD = 3000;
const HOSTS = ['https://api.drand.sh', 'https://api2.drand.sh', 'https://drand.cloudflare.com'];
const DRAW = END - DRAW_BEFORE;
const ROUND = Math.ceil((DRAW - GENESIS) / PERIOD) + 1;

const numbers = [];
let asking = false;

async function ask(wave) {
  const round = ROUND + wave * WAVE / PERIOD;
  asking = true;
  try {
    numbers.push(await Promise.any(HOSTS.map(async (host) => {
      const res = await fetch(`${host}/${CHAIN}/public/${round}`, { signal: AbortSignal.timeout(3000) });
      if (!res.ok) throw new Error(`${host}: ${res.status}`);
      const got = await res.json();
      const hash = crypto.createHash('sha256').update(Buffer.from(got.signature, 'hex')).digest('hex');
      if (got.round !== round || hash !== got.randomness) throw new Error(`${host}: число не сходится с подписью`);
      return got.randomness;
    })));
    console.log(`Розыгрыш: волна ${wave + 1}, раунд ${round}, через ${Date.now() - DRAW - wave * WAVE} мс`);
  } catch { /* ещё не опубликовано или нет связи, повторим */ }
  asking = false;
}

// Сервер сам берёт число сразу после публикации, чтобы зрители получили его до взлёта карт.
setInterval(() => {
  if (!asking && numbers.length < WAVES && Date.now() >= DRAW + numbers.length * WAVE) ask(numbers.length);
}, 300);

// Проверка связи хостинга с drand при запуске: в /rozygrysh/state поле drand станет true.
let drand = false;
Promise.any(HOSTS.map(async (host) => {
  const res = await fetch(`${host}/${CHAIN}/public/latest`, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`${host}: ${res.status}`);
})).then(() => { drand = true; }, () => console.log('Розыгрыш: нет связи с drand'));

module.exports = () => ({ now: Date.now(), year: YEAR, end: END, round: ROUND, numbers, drand });
