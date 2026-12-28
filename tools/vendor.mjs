// Regenerează css/fonts.css, vendor/fonts și js/icons-data.js din pachetele npm.
// Rulare: node tools/vendor.mjs <cale către node_modules cu @fontsource/* și lucide-static>
import fs from 'node:fs'; import path from 'node:path';
const S = process.argv[2]; if (!S) throw new Error('lipsește calea node_modules');
const fonts = { onest: 'Onest', oswald: 'Oswald', anton: 'Anton', caveat: 'Caveat', pacifico: 'Pacifico', lobster: 'Lobster',
  'playfair-display': 'Playfair Display', 'jetbrains-mono': 'JetBrains Mono', vt323: 'VT323', comfortaa: 'Comfortaa',
  'roboto-slab': 'Roboto Slab', bungee: 'Bungee', 'amatic-sc': 'Amatic SC', 'rubik-mono-one': 'Rubik Mono One', 'dela-gothic-one': 'Dela Gothic One' };
let css = '/* Generat de tools/vendor.mjs */\n';
fs.mkdirSync('vendor/fonts', { recursive: true });
for (const [id, fam] of Object.entries(fonts)) {
  for (const w of ['400', '700']) {
    const file = path.join(S, '@fontsource', id, w + '.css'); if (!fs.existsSync(file)) continue;
    for (const m of fs.readFileSync(file, 'utf8').matchAll(/@font-face \{([^}]+)\}/g)) {
      const sub = m[1].match(/-(latin|latin-ext)-\d+-normal/); if (!sub) continue;
      const fn = `${id}-${sub[1]}-${w}.woff2`, range = m[1].match(/unicode-range:\s*([^;]+)/)[1];
      fs.copyFileSync(path.join(S, '@fontsource', id, 'files', `${id}-${sub[1]}-${w}-normal.woff2`), 'vendor/fonts/' + fn);
      css += `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:url(../vendor/fonts/${fn}) format("woff2");unicode-range:${range}}\n`;
    }
  }
}
fs.writeFileSync('css/fonts.css', css);

// nume lucide : cuvinte de căutare în română
const cats = {
  'Casă': 'house:casa acasa|key:cheie|key-round:cheie|lamp:lampa|bed:pat dormitor|sofa:canapea living|bath:baie cada|shower-head:dus baie|door-open:usa|plug:priza stecher curent|cable:cablu|lightbulb:bec lumina|trash:gunoi cos|recycle:reciclare|washing-machine:masina spalat rufe|shirt:tricou haine|hammer:ciocan scule|wrench:cheie scule|drill:bormasina scule|paintbrush:pensula vopsea|package:cutie colet|package-open:cutie deschisa|box:cutie|archive:arhiva cutie|battery-full:baterie|flashlight:lanterna|umbrella:umbrela ploaie|sprout:planta rasad|flower-2:floare planta|leaf:frunza|tree-pine:brad copac|shovel:lopata gradina',
  'Bucătărie': 'coffee:cafea cana|cup-soda:suc pahar|wine:vin pahar|beer:bere|utensils:tacamuri mancare|chef-hat:bucatar|cooking-pot:oala gatit|soup:supa ciorba|pizza:pizza|sandwich:sandvis|egg:ou|milk:lapte|wheat:grau faina|apple:mar fruct|banana:banana|cherry:cirese|grape:struguri|citrus:lamaie portocala|carrot:morcov legume|salad:salata|fish:peste|beef:carne vita|drumstick:pui carne|ice-cream-cone:inghetata|cake:tort aniversare|cake-slice:prajitura|cookie:biscuit|candy:bomboana|refrigerator:frigider|snowflake:congelator fulg iarna|flame:foc picant|microwave:microunde',
  'Atenționări': 'triangle-exclamation-point:atentie pericol|octagon-exclamation-point:stop atentie|ban:interzis|skull:pericol otrava|biohazard:biologic|radiation:radiatie|zap:curent electric fulger|shield:scut protectie|shield-check:siguranta|lock:lacat inchis|lock-open:deschis|eye:ochi vezi|eye-off:ascuns|cigarette-off:nu fumati|wine-off:fara alcool|phone-off:fara telefon|volume-x:liniste|info:informatii|circle-question-mark:intrebare|check:bifa ok|x:gresit nu|circle-check:ok bifa|circle-x:nu|arrow-up:sus sageata|arrow-down:jos sageata|arrow-left:stanga sageata|arrow-right:dreapta sageata|move-up:sus|refresh-cw:reincarca|scissors:foarfeca taie|hand:mana stop',
  'Birou': 'mail:email plic|phone:telefon|smartphone:telefon mobil|map-pin:locatie adresa|calendar:calendar data|clock:ceas ora|alarm-clock:alarma|bell:clopotel|bookmark:semn carte|book:carte|book-open:carte deschisa|notebook-pen:caiet|pencil:creion|pen:pix|paperclip:agrafa|pin:pioneza|folder:dosar|file-text:document|printer:imprimanta|laptop:laptop|monitor:monitor|keyboard:tastatura|mouse:mouse|usb:usb|hard-drive:disc|server:server|wifi:internet wifi|bluetooth:bluetooth|globe:web site|briefcase:serviciu|graduation-cap:scoala|school:scoala|ruler:rigla|calculator:calculator|truck:livrare camion|plane:avion|car:masina|motorbike:motocicleta|bus:autobuz|ship:vapor|train-front:tren|shopping-cart:cos cumparaturi|shopping-bag:sacosa|tag:eticheta pret|percent:reducere procent|badge-percent:reducere|euro:euro bani|credit-card:card bancar|wallet:portofel|receipt:bon|store:magazin|gift:cadou',
  'Suflet & joacă': 'heart:inima dragoste|heart-handshake:prietenie|star:stea|sparkles:sclipici|sun:soare|moon:luna noapte|cloud:nor|cloud-rain:ploaie|rainbow:curcubeu|face-slightly-smiling:zambet|face-grinning:ras|face-neutral:meh|face-slightly-frowning:trist|face-angry:nervos|party-popper:petrecere|crown:coroana|gem:diamant|trophy:trofeu|medal:medalie|eighth-notes:muzica nota|headphones:casti|guitar:chitara|camera:foto|gamepad-2:joc|dices:zaruri|puzzle:puzzle|rocket:racheta|ghost:fantoma|cat:pisica|dog:caine|paw-print:laba animal|bird:pasare|rabbit:iepure|turtle:testoasa|squirrel:veverita|bug:gandac|snail:melc|baby:bebelus|dumbbell:sala sport|volleyball:minge|tent:cort camping|mountain:munte|waves-horizontal:valuri mare|anchor:ancora|compass:busola|palette:pictura|balloon:balon',
  'Sănătate': 'pill:pastila medicament|syringe:injectie|stethoscope:doctor|thermometer:temperatura|heart-pulse:puls|bandage:plasture|cross:cruce medical|droplet:apa picatura|glass-water:apa pahar|hand-heart:ingrijire|person-wheelchair:accesibilitate|activity:activitate|brain:creier|bone:os|toothbrush:periuta dinti',
};
// pictograme folosite doar de interfață
const ui = 'type image qr-code barcode shapes sticker table minus square-dashed pen-tool layout-template wand-sparkles file-input ruler printer undo-2 redo-2 copy trash lock lock-open eye eye-off chevron-up chevron-down chevron-right chevron-left bring-to-front send-to-back text-align-start text-align-center text-align-end align-start-horizontal align-center-horizontal align-end-horizontal align-start-vertical align-center-vertical align-end-vertical plus x zoom-in zoom-out maximize folder-open save download upload settings-2 layers scan-line file-text clipboard-paste camera table-2 languages type-outline bluetooth bluetooth-off bluetooth-searching rotate-cw play square circle triangle star heart hexagon message-square arrow-right slash pencil eraser calendar list-checks grid-3x3 route text-search grid-2x2 calendar-check dices link wifi contact phone mail map-pin calendar-plus message-circle check hash circle-question-mark terminal contrast flask-conical arrow-down-to-line refresh-cw banknote frame move-horizontal search'.split(' ');
const nodes = JSON.parse(fs.readFileSync(path.join(S, 'lucide-static/icon-nodes.json')));
const n = v => +v || 0;
const toPath = ([t, a]) => {
  if (t === 'path') return a.d.replace(/^m\s*(-?\d*\.?\d+)[\s,]*(-?\d*\.?\d+)[\s,]*(?=([-.\d])?)/, (_, x, y, n) => `M${x} ${y}${n ? 'l' : ''}`); // „m” inițial e absolut doar la începutul căii
  if (t === 'line') return `M${a.x1} ${a.y1}L${a.x2} ${a.y2}`;
  if (t === 'polyline' || t === 'polygon') return 'M' + a.points.trim() + (t === 'polygon' ? 'Z' : '');
  if (t === 'circle' || t === 'ellipse') { const rx = n(a.rx ?? a.r), ry = n(a.ry ?? a.r), x = n(a.cx), y = n(a.cy); return `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`; }
  if (t === 'rect') { const x = n(a.x), y = n(a.y), w = n(a.width), h = n(a.height), r = n(a.rx ?? a.ry);
    return r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z` : `M${x} ${y}h${w}v${h}h${-w}z`; }
  throw new Error(t);
};
const paths = {}, out = {}, miss = [];
const add = k => { if (paths[k]) return true; if (!nodes[k]) { miss.push(k); return false; } paths[k] = nodes[k].map(toPath).join(''); return true; };
for (const [c, s] of Object.entries(cats)) out[c] = s.split('|').map(x => x.split(':')).filter(([k]) => add(k));
ui.forEach(add);
fs.writeFileSync('js/icons-data.js', '// Generat de tools/vendor.mjs din Lucide (ISC)\nexport const ICONS=' + JSON.stringify(paths) + ';\nexport const ICON_CATS=' + JSON.stringify(out) + ';\n');
console.log('pictograme', Object.keys(paths).length, 'lipsă', miss.join(' '));
