import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/public');

const products = [
  ['aura', 'Наушники', '#187a68', 'head'],
  ['nest', 'Клавиатура', '#3d6b8a', 'keys'],
  ['orbit', 'Мышь', '#b77932', 'mouse'],
  ['lumen', 'Монитор', '#3d5a4c', 'screen'],
  ['desk', 'Лампа', '#c4a15a', 'lamp'],
  ['transit', 'Рюкзак', '#6b5344', 'bag'],
  ['pulse', 'Колонка', '#8a3d4a', 'speaker'],
  ['frame', 'Камера', '#44556b', 'cam'],
];

function productSvg(title, color, kind) {
  const glyph = {
    head: '<path d="M120 210c0-70 36-110 80-110s80 40 80 110" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/><rect x="92" y="190" width="36" height="70" rx="16" fill="#fff"/><rect x="272" y="190" width="36" height="70" rx="16" fill="#fff"/>',
    keys: `<rect x="90" y="150" width="220" height="120" rx="16" fill="#fff"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${108 + i * 32}" y="168" width="22" height="22" rx="4" fill="${color}"/><rect x="${108 + i * 32}" y="200" width="22" height="22" rx="4" fill="${color}"/><rect x="${108 + i * 32}" y="232" width="22" height="22" rx="4" fill="${color}"/>`).join('')}`,
    mouse: `<ellipse cx="200" cy="200" rx="58" ry="84" fill="#fff"/><path d="M200 130 v70" stroke="${color}" stroke-width="6"/>`,
    screen: '<rect x="80" y="120" width="240" height="150" rx="12" fill="#123"/><rect x="96" y="136" width="208" height="118" rx="6" fill="#d7efe8"/><rect x="170" y="278" width="60" height="14" rx="4" fill="#fff"/><rect x="140" y="292" width="120" height="10" rx="4" fill="#fff"/>',
    lamp: '<path d="M150 120 h100 l-18 70 h-64 z" fill="#fff"/><rect x="192" y="190" width="16" height="90" fill="#fff"/><ellipse cx="200" cy="290" rx="50" ry="12" fill="#fff"/>',
    bag: '<path d="M140 160 h120 v150 h-120 z" fill="#fff"/><path d="M165 160 v-28 a35 35 0 0 1 70 0 v28" fill="none" stroke="#fff" stroke-width="12"/>',
    speaker: `<rect x="145" y="110" width="110" height="190" rx="24" fill="#fff"/><circle cx="200" cy="175" r="32" fill="${color}"/><circle cx="200" cy="250" r="16" fill="${color}"/>`,
    cam: `<rect x="110" y="150" width="150" height="100" rx="16" fill="#fff"/><circle cx="185" cy="200" r="28" fill="${color}"/><rect x="250" y="175" width="40" height="28" rx="6" fill="#fff"/>`,
  }[kind];
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
  <rect width="400" height="400" fill="#e7f2ee"/>
  <rect x="36" y="36" width="328" height="328" rx="28" fill="${color}"/>
  ${glyph}
  <text x="200" y="360" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" fill="#202722">${title}</text>
</svg>`;
}

function card(x, y, title, price, color) {
  return `<rect x="${x}" y="${y}" width="300" height="250" rx="16" fill="#ffffff" stroke="#e4e7e1"/>
    <rect x="${x + 16}" y="${y + 16}" width="268" height="130" rx="12" fill="${color}"/>
    <text x="${x + 20}" y="${y + 180}" font-family="Arial, sans-serif" font-size="18" fill="#202722">${title}</text>
    <text x="${x + 20}" y="${y + 210}" font-family="Arial, sans-serif" font-size="16" fill="#187a68">${price}</text>`;
}

function page(body) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="900" viewBox="0 0 1440 900">
  <rect width="1440" height="900" fill="#f7f7f4"/>
  <rect width="1440" height="72" fill="#ffffff"/>
  <text x="48" y="44" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#187a68">Магазин</text>
  <text x="280" y="44" font-family="Arial, sans-serif" font-size="16" fill="#202722">Каталог</text>
  <text x="400" y="44" font-family="Arial, sans-serif" font-size="16" fill="#737b75">Корзина</text>
  <text x="510" y="44" font-family="Arial, sans-serif" font-size="16" fill="#737b75">Заказы</text>
  ${body}
</svg>`;
}

fs.mkdirSync(path.join(root, 'products'), { recursive: true });
fs.mkdirSync(path.join(root, 'heatmaps'), { recursive: true });
for (const [file, title, color, kind] of products) {
  fs.writeFileSync(path.join(root, 'products', `${file}.svg`), productSvg(title, color, kind));
}

const catalogCards = [
  ['Наушники Aura', '4 590 Br', '#187a68', 70, 160],
  ['Клавиатура Nest', '7 890 Br', '#3d6b8a', 510, 160],
  ['Мышь Orbit', '2 490 Br', '#b77932', 950, 160],
  ['Монитор Lumen', '24 990 Br', '#3d5a4c', 70, 500],
  ['Лампа Desk', '3 190 Br', '#c4a15a', 510, 500],
  ['Рюкзак Transit', '5 690 Br', '#6b5344', 950, 500],
].map(([title, price, color, x, y]) => card(x, y, title, price, color)).join('');

const orderRows = [220, 360, 500].map((y, i) => `<rect x="70" y="${y}" width="1100" height="110" rx="12" fill="#fff" stroke="#e4e7e1"/>
  <text x="100" y="${y + 48}" font-family="Arial, sans-serif" font-size="18" fill="#202722">Заказ ${i + 1}</text>
  <text x="100" y="${y + 80}" font-family="Arial, sans-serif" font-size="15" fill="#737b75">Доставлен · 7 080 Br</text>`).join('');

fs.writeFileSync(path.join(root, 'heatmaps', 'home.svg'), page(`
  <text x="70" y="140" font-family="Arial, sans-serif" font-size="36" font-weight="700" fill="#202722">Техника на каждый день</text>
  <rect x="70" y="300" width="300" height="56" rx="10" fill="#187a68"/>
  <text x="220" y="334" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#fff">В каталог</text>
  ${card(70, 480, 'Наушники Aura', '4 590 Br', '#187a68')}
  ${card(510, 480, 'Клавиатура Nest', '7 890 Br', '#3d6b8a')}
  ${card(950, 480, 'Мышь Orbit', '2 490 Br', '#b77932')}
`));
fs.writeFileSync(path.join(root, 'heatmaps', 'catalog.svg'), page(`<text x="70" y="130" font-family="Arial, sans-serif" font-size="32" font-weight="700" fill="#202722">Каталог</text>${catalogCards}`));
fs.writeFileSync(path.join(root, 'heatmaps', 'cart.svg'), page(`
  <text x="70" y="130" font-family="Arial, sans-serif" font-size="32" font-weight="700" fill="#202722">Корзина</text>
  <rect x="70" y="170" width="860" height="90" rx="12" fill="#fff" stroke="#e4e7e1"/>
  <text x="100" y="222" font-family="Arial, sans-serif" font-size="18" fill="#202722">Наушники Aura · 1 шт.</text>
  <rect x="70" y="280" width="860" height="90" rx="12" fill="#fff" stroke="#e4e7e1"/>
  <text x="100" y="332" font-family="Arial, sans-serif" font-size="18" fill="#202722">Мышь Orbit · 1 шт.</text>
  <rect x="860" y="680" width="280" height="56" rx="10" fill="#187a68"/>
  <text x="1000" y="714" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#fff">Оформить</text>
`));
fs.writeFileSync(path.join(root, 'heatmaps', 'checkout.svg'), page(`
  <text x="70" y="130" font-family="Arial, sans-serif" font-size="32" font-weight="700" fill="#202722">Оформление</text>
  <rect x="70" y="180" width="640" height="56" rx="10" fill="#fff" stroke="#e4e7e1"/>
  <text x="90" y="214" font-family="Arial, sans-serif" font-size="16" fill="#737b75">Имя</text>
  <rect x="70" y="260" width="640" height="56" rx="10" fill="#fff" stroke="#e4e7e1"/>
  <text x="90" y="294" font-family="Arial, sans-serif" font-size="16" fill="#737b75">Телефон</text>
  <rect x="70" y="340" width="640" height="100" rx="10" fill="#fff" stroke="#e4e7e1"/>
  <text x="90" y="380" font-family="Arial, sans-serif" font-size="16" fill="#737b75">Адрес</text>
  <rect x="900" y="640" width="280" height="64" rx="10" fill="#187a68"/>
  <text x="1040" y="678" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#fff">Оплатить</text>
`));
fs.writeFileSync(path.join(root, 'heatmaps', 'orders.svg'), page(`
  <text x="70" y="130" font-family="Arial, sans-serif" font-size="32" font-weight="700" fill="#202722">Заказы</text>
  ${orderRows}
`));
fs.writeFileSync(path.join(root, 'heatmaps', 'profile.svg'), page(`
  <text x="70" y="130" font-family="Arial, sans-serif" font-size="32" font-weight="700" fill="#202722">Профиль</text>
  <rect x="70" y="200" width="480" height="56" rx="10" fill="#fff" stroke="#e4e7e1"/>
  <text x="90" y="234" font-family="Arial, sans-serif" font-size="16" fill="#202722">Иван Клиентов</text>
  <rect x="70" y="280" width="480" height="56" rx="10" fill="#fff" stroke="#e4e7e1"/>
  <text x="90" y="314" font-family="Arial, sans-serif" font-size="16" fill="#737b75">client@demo.local</text>
  <rect x="70" y="640" width="220" height="56" rx="10" fill="#187a68"/>
  <text x="180" y="674" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#fff">Сохранить</text>
`));

console.log('wrote', root);
