'use strict';
// Each character is a pixel. Keep the same dark plum outline as the pet sprites.
const PIX = {
  book: [
    '..########..',
    '.##yyyyyy##.',
    '.#r#wwwwww#.',
    '.#r#wwwww#..',
    '.#r######...',
    '.#r#ppppp#..',
    '.#r#pwwwp#..',
    '.#r#ppppp#..',
    '.#r#pwwpp#..',
    '.#r#ppppp#..',
    '.#########..',
  ],
  house: [
    '.....##.....',
    '....#rr#..#.',
    '...#ryyr###.',
    '..#ryyyyr##.',
    '.#ryyyyyyr#.',
    '#rrrrrrrrrr#',
    '.#wwwwwwww#.',
    '.#ww###www#.',
    '.#ww#bb#ww#.',
    '.#ww#bc#ww#.',
    '.#yy#bb#yy#.',
    '.##########.',
  ],
  plant: [
    '........###.',
    '..##...#ll#.',
    '.#gg#.#llg#.',
    '.#glg#ggg#..',
    '..##g#g##...',
    '....#g#.....',
    '..#######...',
    '.#yyyyyyy#..',
    '..#rrrrr#...',
    '..#ryyrr#...',
    '...#rrr#....',
    '....###.....',
  ],
  box: [
    '............',
    '..########..',
    '.#oooooooo#.',
    '############',
    '#yyyy##yyyy#',
    '#rrr#yy#rrr#',
    '.##########.',
    '.#y#yyyy#r#.',
    '.#y#yyyy#r#.',
    '.#yyyyyrrr#.',
    '.##########.',
  ],
  ball: [
    '....####....',
    '..##wwrr##..',
    '.#wwrrrppp#.',
    '#wwrrrrpppp#',
    '#bwwrrppppp#',
    '#bbwwpppppp#',
    '#bbbwyyyyyy#',
    '#bbbwyyyyyo#',
    '#cbwwyyyooo#',
    '.#cwwyoooo#.',
    '..##wwoo##..',
    '....####....',
  ],
  lamp: [
    '....####....',
    '...#yyyy#...',
    '..#yyywyy#..',
    '..#yywwyy#..',
    '.#oyyyyyyo#.',
    '.##########.',
    '.....##..#..',
    '.....##..y..',
    '.....##.....',
    '...##pp##...',
    '..#pppppp#..',
    '..########..',
  ],
  pillow: [
    '............',
    '##........##',
    '#p########p#',
    '#pppppppppp#',
    '.#ppwwppwp#.',
    '.#pppwwwpp#.',
    '.#ppppwppp#.',
    '#pprrrrrrrp#',
    '#rrrrrrrrrr#',
    '##xxxxxxxx##',
  ],
  shelf: [
    '############',
    '#oyyyyyyyyo#',
    '#o#b#ww#p#o#',
    '#o#b#gg#p#o#',
    '#oyyyyyyyyo#',
    '############',
    '#o#rr#yy##o#',
    '#o#pp#ggp#o#',
    '#oyyyyyyyyo#',
    '############',
    '.#o#....#o#.',
  ],
  globe: [
    '....####....',
    '..##wwbb##..',
    '.#wwbbbbbb#.',
    '.#wbbwbwbb#.',
    '#bbbwg#bbbb#',
    '#bb#ggg#wbb#',
    '#b#ggggg#bb#',
    '.#wwwowwww#.',
    '..########..',
    '..#ryyyyr#..',
    '.##########.',
  ],
  star: [
    '.....##.....',
    '....#yy#....',
    '....#yy#....',
    '####ywyy####',
    '#yyywyyyyyy#',
    '.#yyyyyyyo#.',
    '..#yyyyyo#..',
    '..#yyyyyo#..',
    '.#yyyyyyyo#.',
    '.#yyo##yyo#.',
    '.#o##..##o#.',
    '..#......#..',
  ],
  fountain: [
    '.....bb.....',
    '...bbwwbb...',
    '..b.bwwb.b..',
    '..w.bwwb.w..',
    '....#cc#....',
    '...#bbbb#...',
    '..########..',
    '....#ww#....',
    '.bbb#cc#bbb.',
    '#cccccccccc#',
    '.#bbbbbbbb#.',
    '..########..',
  ],
  castle: [
    '.#........#.',
    '.#r#....#r#.',
    '.#........#.',
    '###..##..###',
    '#p###yy###p#',
    '#p#pppppp#p#',
    '#p#p#pp#p#p#',
    '#p#pppppp#p#',
    '#p#p####p#p#',
    '#p#p#oo#p#p#',
    '############',
  ],
  crown: [
    '............',
    '.....##.....',
    '##..#yy#..##',
    '#y##yyyy##y#',
    '#yyyrwwryyy#',
    '.#yyyyyyyy#.',
    '.#oooooooo#.',
    '.#yybyybyy#.',
    '.##########.',
  ],
  frog: [
    '..##....##..',
    '.#ww####ww#.',
    '.#w#llll#w#.',
    '#glggllgglg#',
    '#gl#llll#lg#',
    '.#gl####lg#.',
    '..#ggllgg#..',
    '.#g#wwww#g#.',
    '#gg#wwww#gg#',
    '####gggg####',
  ],
  mess: [
    '..##........',
    '..#y#...##..',
    '...#y#..#r#.',
    '...###...##.',
    '......##....',
    '.#..##rr#...',
    '..##yyyyy#..',
    '...#######..',
  ],
  friends: [
    '..##....##..',
    '.#pp#..#yy#.',
    '#pppp##yyyy#',
    '#pwwppyyyyy#',
    '#pppppyyyyy#',
    '.##ppyyyyr#.',
    '..#ppyyyr#..',
    '...#pyyr#...',
    '....#yr#....',
    '.....##.....',
  ],
  fish: [
    '............',
    '....###.....',
    '...#yyy###.#',
    '..#yyyrroo##',
    '.#w#yyryyo##',
    '.#yyyyrroo##',
    '..#rrro###.#',
    '...####.....',
  ],
  tree: [
    '.....##.....',
    '....#ll#....',
    '...#lllg#...',
    '..#llglgg#..',
    '...#lllg#...',
    '..#llgglg#..',
    '.#lllggggg#.',
    '..#lglggg#..',
    '.#lglggggg#.',
    '#gggggggggg#',
    '####oo######',
    '....##......',
  ],
};
PIX.pot = PIX.plant;
PIX.snowman = [
  '....###.....',
  '...#####....',
  '...#www#....',
  '...#w#o##...',
  '...#www#....',
  '..#rrrrr#...',
  '..#wwwww#...',
  '.#www#www#..',
  '.#wwwwwww#..',
  '.#www#www#..',
  '..#######...',
];
PIX.cake = [
  '.....y......',
  '.....#......',
  '...##r##....',
  '..#wwpww#...',
  '.#ppppppp#..',
  '.#yyyyyyy#..',
  '.#wwwwwww#..',
  '.#yyyyyyy#..',
  '###########.',
];
PIX.nova = PIX.star;
PIX.flutter = [
  '............',
  '##........##',
  '#p#..##..#p#',
  '#rp##..##pr#',
  '#yrp####pry#',
  '.##rr##rr##.',
  '...######...',
  '..#yp##py#..',
  '..#pr##rp#..',
  '...##..##...',
];
PIX.paw = [
  '...##..##...',
  '...##..##...',
  '##........##',
  '##..####..##',
  '...######...',
  '..########..',
  '..########..',
  '...##..##...',
];
PIX.grain = [
  '......yy....',
  '...y..yo.yy.',
  '...oy.y.oy..',
  '....oyyyo...',
  '...yy.yy....',
  '...oyyy.....',
  '.....y......',
  '....yg......',
  '....g.......',
  '...g........',
];
PIX.berry = [
  '....gg.g....',
  '..##glg###..',
  '.#rrrglrrr#.',
  '#rwyrrryrrr#',
  '#rrryrrryrr#',
  '#ryrrryrryr#',
  '.#rryrryrr#.',
  '..#rryrrr#..',
  '...#rryr#...',
  '....####....',
];
PIX.milk = [
  '...######...',
  '...#bbbb#...',
  '...#wwww#...',
  '..#wwwwwb#..',
  '.#wwwwwwwb#.',
  '.#bbbbbbbc#.',
  '.#bbwwbbbc#.',
  '.#bwwwwbbc#.',
  '.#bbwwbbbc#.',
  '.#wwwwwwwb#.',
  '..########..',
];
PIX.wood = [
  '.......##...',
  '..##..#yo#..',
  '.#yo##yo#...',
  '..#oyooo###.',
  '...#oooyoo#.',
  '...#oo####..',
  '..#yoo#.....',
  '.#yoo#......',
  '#yoo#.......',
  '###.........',
];
PIX.carrot = [
  '........gg.g',
  '.......gggg.',
  '....###ggggg',
  '...#yyy##.gg',
  '..#oyyyyy#..',
  '..#yyyoyo#..',
  '.#oyyyyy#...',
  '.#yyyy##....',
  '#oyy##......',
  '#yo#........',
  '###.........',
];
PIX.mushroom = [
  '....####....',
  '..##rrrr##..',
  '.#rrwwrrwr#.',
  '.#rrwwrrrr#.',
  '#rwrrrrwwrr#',
  '#rrrwwrwwrr#',
  '############',
  '....#ww#....',
  '...#wwwy#...',
  '...#wwwy#...',
  '....####....',
];
PIX.leaf = [
  '.......#####',
  '....###gllg#',
  '...#ggllglg#',
  '..#llggllgg#',
  '..#glgllgg#.',
  '..#ggllgg#..',
  '..#gllgg#...',
  '..#lg###....',
  '.#g##.......',
  '##..........',
];
PIX.honey = [
  '..########..',
  '..#oooooo#..',
  '..########..',
  '.#yyyyyyyo#.',
  '#ywwyyyyyyo#',
  '#ywyoooooyo#',
  '#yyyowwwoyo#',
  '#oyyoooooyo#',
  '.#oyyyyyyo#.',
  '..########..',
];
PIX.rice = [
  '............',
  '.....##.....',
  '...##ww##...',
  '..#wwwwww#..',
  '.#wbwwwbww#.',
  '############',
  '#bbbwwwwbbc#',
  '.#bbbbbbbc#.',
  '..#bbbbb#...',
  '...#####....',
];
PIX.ice = [
  '.....##.....',
  '...##ww##...',
  '.##wbbbbw##.',
  '#wwwwwwwwww#',
  '#bbwwwwbbbc#',
  '#bbwbwbbbbc#',
  '#bbwbwbbbbc#',
  '#cbbbwbbccc#',
  '.##ccwcc##..',
  '...#####....',
];
PIX.shell = [
  '....####....',
  '..##pppp##..',
  '.#wpwppwpw#.',
  '#pppwppwppp#',
  '#wppwppwppw#',
  '.#wpwppwpw#.',
  '..#wpwwpw#..',
  '...#pppp#...',
  '...######...',
];
PIX.pearl = [
  '....####....',
  '..##wwww##..',
  '.#wwwwwwww#.',
  '.#wwwppwww#.',
  '#wwwwwwwppp#',
  '#wwwwwppppp#',
  '.#wwpppppp#.',
  '..##pppp##..',
  '....####....',
];
PIX.key = [
  '.......###..',
  '......#yyy#.',
  '.....#yy#yy#',
  '.....#y#.#y#',
  '.....#yy#yy#',
  '....#y#yyy#.',
  '...#y#.###..',
  '..#y#.......',
  '.#yyy#......',
  '#y#y#.......',
  '.#.#........',
];
PIX.rune = [
  '....####....',
  '...#cccc#...',
  '..#ccyycc#..',
  '..#cyyyyc#..',
  '..#ccyycc#..',
  '..#cccycc#..',
  '..#ccyycc#..',
  '..#cycccc#..',
  '..#cccccc#..',
  '...######...',
];
PIX.firefly = [
  '...#....#...',
  '....#..#....',
  '.##..##..##.',
  '#ww######ww#',
  '#wb#yyyy#bw#',
  '.##ywwwwy##.',
  '..#ywwwwy#..',
  '...#yyyy#...',
  '....####....',
];
PIX.scale = [
  '..########..',
  '.#bbbbbbbc#.',
  '.#bwwbbbbc#.',
  '.#bbbwbbbc#.',
  '..#bbbbbc#..',
  '...#bbbc#...',
  '....#bc#....',
  '.....##.....',
];
PIX.quartz = [
  '.....##.....',
  '....#ww#....',
  '...#wwbp#...',
  '..#wwbbpp#..',
  '..#wbbppp#..',
  '..#wbpppc#..',
  '..#bpppcc#..',
  '...#ppcc#...',
  '....####....',
];
const colors = {
  '#': '#412f51',
  x: '#412f51',
  y: '#ffcf64',
  o: '#bf704e',
  w: '#fff8e1',
  p: '#cc9bf4',
  r: '#ed7b75',
  g: '#3f997c',
  l: '#aadb72',
  b: '#66c8ed',
  c: '#6483cf',
};
const icons = {};
function pixel(id) {
  if (icons[id]) return icons[id];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 12;
  const ctx = cv.getContext('2d');
  (PIX[id] || PIX.star).forEach((line, y) =>
    [...line].forEach((c, x) => {
      if (colors[c]) {
        ctx.fillStyle = colors[c];
        ctx.fillRect(x, y, 1, 1);
      }
    }),
  );
  return (icons[id] = cv.toDataURL());
}
function tile(id, label = '') {
  const i = new Image();
  i.src = pixel(id);
  i.alt = label;
  return i;
}
const coatFilter = (n) =>
  [
    'none',
    'hue-rotate(247deg)',
    'hue-rotate(116deg)',
    'hue-rotate(310deg)',
    'hue-rotate(177deg) saturate(1.5)',
  ][n] || 'none';
const spots = [
  [9, 53],
  [84, 39],
  [10, 67],
  [90, 68],
  [31, 88],
  [68, 88],
];
function objects(box, w, interactive = false) {
  box.replaceChildren();
  function place(node, x, y) {
    node.style.left = x + '%';
    node.style.top = y + '%';
    box.append(node);
  }
  for (const [id, pos] of Object.entries(w.layout || {})) {
    const node = document.createElement(interactive ? 'button' : 'span');
    node.append(tile(id, META.world.decor[id][0]));
    node.dataset.item = id;
    if (interactive) node.onclick = () => doAction('interact', id);
    place(node, ...spots[+pos]);
  }
  if (w.snowman === new Date().getUTCFullYear() && w.climate?.season === 'Зима')
    place(tile('snowman'), 42, 46);
  if (w.frogHouse) place(tile('house'), 57, 46);
  if (w.frog) place(tile('frog', 'Квак'), 64, 47);
  if (w.mess) {
    const b = document.createElement('button');
    b.append(tile('mess', 'Убрать осколки'));
    b.onclick = () => doAction('interact', 'sweep');
    place(b, 47, 92);
  }
  if (w.visitor?.[0] > w.now) {
    const i = new Image();
    i.src = art(speciesMeta(w.visitor[2]).img);
    i.alt = w.visitor[1];
    i.className = 'visitor';
    place(i, 24, 70);
  }
}
function tint(el, theme = {}) {
  const wall = ['transparent', '#5adbc455', '#b783fa65', '#61c4ff55'][theme.wall || 0];
  const floor = ['transparent', '#7a345066', '#fff4b588', '#9f75ed88'][theme.floor || 0];
  el.style.background = 'linear-gradient(' + wall + ' 0 66%, ' + floor + ' 66% 100%)';
  el.style.boxShadow = ['none', 'inset 0 0 90px #ffad3399', 'inset 0 0 150px #453195bb'][
    theme.light || 0
  ];
}
function landscape(cv, scene) {
  const c = cv.getContext('2d');
  cv.width = 160;
  cv.height = scene === 'map' ? 150 : 73;
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(Math.floor(x), Math.floor(y), w, h);
  };
  const tree = (x, y, n = 1) => {
    rect(x - 1, y, 3, 4, '#945757');
    for (let i = 0; i < 6 * n; i++) {
      const r = Math.floor(i * 0.65);
      rect(x - r, y + i - 6 * n, 2 * r + 1, 2, '#438e71');
      rect(x - r, y + i - 6 * n, r + 1, 1, '#79ba73');
    }
  };
  const water = scene === 'pond',
    garden = scene === 'garden' || scene === 'yard';
  if (scene === 'map') {
    for (let x = 0; x < 160; x++)
      for (let y = 0; y < 150; y++) {
        const d = x + Math.sin(y * 0.12) * 5 + Math.cos(y * 0.05) * 8,
          r = Math.hypot(x - 135, y - 113);
        rect(
          x,
          y,
          1,
          1,
          r < 16
            ? '#a8d97b'
            : r < 20
              ? '#f9d991'
              : d > 124
                ? '#77cce0'
                : d > 117
                  ? '#ffe39c'
                  : y < 24 + 6 * Math.sin(x * 0.13)
                    ? '#dbf4ff'
                    : x < 50
                      ? '#81be87'
                      : '#b4dc81',
        );
      }
    for (let i = 0; i < 158; i++) {
      const x = (i * 41) % 158,
        y = (i * 29) % 148;
      if (x < 51 && y > 32) tree(x, y);
      else rect(x, y, 3, 1, x > 120 ? '#b0eeee' : '#e7eeab');
    }
    for (let x = 5; x < 126; x += 19)
      for (let k = 0; k < 14; k++) rect(x - k, 6 + k, 2 * k + 1, 1, k < 6 ? '#fff' : '#8fa1c2');
    const sites = Object.values(META.world.routes);
    for (const [i, j] of [
      [0, 2],
      [2, 1],
      [2, 3],
      [3, 7],
      [7, 0],
      [0, 6],
      [6, 1],
      [1, 9],
      [6, 8],
      [6, 4],
      [4, 5],
    ]) {
      const [a, b] = sites[i],
        [x, y] = sites[j];
      for (let k = 0; k < 40; k += 2)
        rect((a + ((x - a) * k) / 40) * 1.6, (b + ((y - b) * k) / 40) * 1.5, 3, 2, '#fff4c6');
    }
    return;
  }
  rect(0, 0, 160, 73, water ? '#72c7ee' : garden ? '#aae1fc' : '#ffdfc8');
  if (water) {
    for (let i = 0; i < 80; i++) rect((i * 29) % 160, (i * 17) % 73, 4, 1, '#bcf4fb');
    rect(0, 62, 160, 12, '#f6ca8b');
    return;
  }
  if (garden) {
    rect(0, 39, 160, 35, '#a1d46c');
    for (let j = 0; j < 13; j++) tree(j * 15, 43, 2);
    rect(120, 8, 12, 12, '#fff5b2');
    for (let i = 0; i < 57; i++)
      rect((i * 29) % 160, 46 + ((i * 17) % 27), 2, 2, i % 2 ? '#ffac95' : '#fff9bc');
    if (scene === 'garden')
      for (let i = 0; i < 3; i++) {
        rect(17 + i * 46, 45, 34, 17, '#925450');
        rect(18 + i * 46, 45, 32, 14, '#d68d61');
      }
  } else {
    for (let i = 0; i < 160; i += 8) rect(i, 0, 3, 50, '#ffcfac');
    rect(0, 49, 160, 24, '#cc875c');
    for (let i = 0; i < 3; i++) rect(0, 50 + i * 8, 160, 7, '#f1ae7f');
    rect(55, 4, 50, 35, '#865268');
    rect(57, 6, 46, 31, '#97daf5');
    rect(79, 6, 2, 31, '#fff');
    rect(57, 18, 46, 2, '#fff');
    if (scene === 'kitchen') {
      rect(6, 24, 20, 30, '#774760');
      rect(7, 25, 18, 28, '#f7fbe2');
      rect(8, 36, 16, 1, '#986a78');
      rect(115, 32, 35, 20, '#e28478');
      rect(112, 31, 41, 3, '#fff');
      rect(124, 37, 17, 11, '#6b5068');
    }
    if (scene === 'bath') {
      rect(30, 40, 100, 19, '#929bdd');
      rect(26, 37, 108, 7, '#fafaff');
      for (let i = 0; i < 26; i++) rect(32 + ((i * 47) % 90), 30 + ((i * 13) % 9), 6, 6, '#ebfdff');
    }
  }
}
async function postcard(photo) {
  const [ts, caption, sp, name, gen, coat, guest, form, pattern] = photo;
  const cv = document.createElement('canvas');
  cv.width = 720;
  cv.height = 820;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const draw = async (src, x, y, w, h, filter = 'none') => {
    const i = new Image();
    i.src = src;
    await i.decode();
    ctx.filter = filter;
    ctx.drawImage(i, x, y, w, h);
    ctx.filter = 'none';
  };
  ctx.fillStyle = '#fff9ee';
  ctx.fillRect(0, 0, 720, 820);
  await draw(art('room.png'), 24, 24, 672, 630);
  await draw(art(speciesMeta(sp).img), guest ? 79 : 191, 263, 338, 338, coatFilter(coat));
  if (guest) await draw(art(speciesMeta(guest).img), 388, 338, 255, 255);
  if (form) await draw(pixel(formIcon(form)), guest ? 204 : 311, 198, 85, 85);
  ctx.fillStyle = '#39264f';
  ctx.textAlign = 'center';
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(caption, 360, 722, 660);
  ctx.font = '24px sans-serif';
  ctx.fillText(
    name + '  ·  ' + new Date(ts * 1000).toLocaleDateString('ru-RU') + '  ·  Поколение ' + gen,
    360,
    772,
    660,
  );
  return cv;
}
