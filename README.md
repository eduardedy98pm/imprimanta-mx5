# Atelier MX05

Aplicație web pentru mini imprimanta termică **MX05** (și rudele ei: MX06, MX08, MX10, GB01–GB03, GT01). Proiectezi etichete și foi direct în browser, iar pagina le trimite imprimantei prin Bluetooth. Nu are server, cont sau instalare; proiectele rămân în browserul tău.

## Pornire

Web Bluetooth cere **HTTPS** sau `localhost` și un browser **Chrome ori Edge** (Android, Windows, Mac, Linux). Pe iPhone, Safari nu are Web Bluetooth; încearcă aplicația Bluefy.

**Pe telefon, prin GitHub Pages:** Settings → Pages → *Deploy from a branch* → alege ramura și folderul `/ (root)`. Adresa va fi `https://<utilizator>.github.io/imprimanta-mx5/`. Din meniul Chrome, *Adaugă pe ecranul de pornire* o transformă în aplicație care merge și fără internet.

**Pe calculator:** `npm start`, apoi `http://localhost:8080`.

Înainte de conectare închide Fun Print (imprimanta acceptă o singură conexiune) și nu o împerechea din setările telefonului.

## Ce știe

| Secțiune | Conținut |
|---|---|
| **Elemente** | text (15 fonturi cu diacritice, contur, umbră, negativ, arc, potrivire automată), imagini, pictograme, emoji, desen liber, tabele, forme, linii, chenare, straturi |
| **Coduri** | QR (3 aspecte), Micro QR, Data Matrix, Aztec, PDF417, EAN-13/8, UPC-A, Code 128/39, ITF-14, Codabar, markere AR (ArUco original, 0–1023) |
| **Șabloane** | 29 gata făcute, plus ale tale |
| **Generatoare** | QR pentru Wi-Fi, contact, WhatsApp, eveniment etc.; calendar, liste, obiceiuri, sudoku, labirint, căutare de cuvinte, bingo, riglă, hârtie de notițe, bon |
| **Convertoare** | fotografii (12 trame), foto în contur, PDF, text/Markdown, CSV, fonturi proprii, Morse, Braille, binar și altele |
| **Pagină** | rolă continuă, etichete fixe, rotunde, banner culcat, poster pe mai multe fâșii |
| **Tipărire** | materiale (hârtie, autocolant, fotografie, proprii), căldură, viteză, copii, serii, linii de tăiere, test de căldură, consolă |

### Câmpuri automate

Merg în orice text sau cod: `{data}`, `{data+30}` (zile), `{data+6l}` (luni), `{data+1a}` (ani), `{data+30:LL.AAAA}` (format), `{ora}`, `{zi}`, `{luna}`, `{an}`, `{nr}` (numărul din serie) și `{Coloană}` din tabelul CSV încărcat.

### Hârtie și autocolant

Fiecare material își ține minte căldura, viteza și spațierile. La o rolă nouă rulează **Tipărire → Test de căldură**, alege treapta cu text negru și cod citibil, apoi *Salvează materialul*. Valorile inițiale sunt puncte de pornire. Aplicația nu detectează spațiul dintre etichetele pretăiate: pune formatul exact al etichetei și distanța dintre ele la *Spațiu între bucăți*.

## Structură

- `js/protocol.js` cadrele `51 78`, `js/ble.js` conexiunea, controlul fluxului și oprirea
- `js/raster.js` tramare, rotire, împachetare; `js/elements.js`, `js/codes.js`, `js/generators.js` desenul
- `js/doc.js` compunerea paginii și a lucrării; `js/stage.js`, `js/props.js`, `js/add.js`, `js/main.js` interfața
- `tools/vendor.mjs` regenerează fonturile și pictogramele

Nu există pas de compilare. Protocolul urmează implementarea publică (CC0) din [Cat-Printer](https://github.com/NaitLee/Cat-Printer). Biblioteci incluse: [bwip-js](https://github.com/metafloor/bwip-js) (MIT), [PDF.js](https://github.com/mozilla/pdf.js) (Apache 2.0), [Lucide](https://lucide.dev) (ISC), fonturi Google Fonts (OFL, prin Fontsource).
