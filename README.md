# Atelier MX06

Aplicație web pentru mini imprimanta termică **MX06** (și rudele ei: MX05, MX08, MX10, GB01–GB03, GT01). Proiectezi etichete și foi direct în browser, iar pagina le trimite imprimantei prin Bluetooth. Nu are server, cont sau instalare; proiectele rămân în browserul tău.

## Pornire

Web Bluetooth cere **HTTPS** sau `localhost` și un browser **Chrome ori Edge** (Android, Windows, Mac, Linux). Pe iPhone, Safari nu are Web Bluetooth; încearcă aplicația Bluefy.

**Pe telefon, prin GitHub Pages:** Settings → Pages → *Deploy from a branch* → alege ramura și folderul `/ (root)`. Adresa va fi `https://<utilizator>.github.io/imprimanta-mx5/`. Din meniul Chrome, *Adaugă pe ecranul de pornire* o transformă în aplicație care merge și fără internet.

**Pe calculator:** `npm start`, apoi `http://localhost:8080`.

Înainte de conectare închide Fun Print (imprimanta acceptă o singură conexiune) și nu o împerechea din setările telefonului.

## Ce știe

| Secțiune | Conținut |
|---|---|
| **Elemente** | text (21 de fonturi cu diacritice, contur, umbră, negativ, arc, potrivire automată, 15 stiluri gata făcute); 23 de elemente inteligente (date pe rânduri, liste, pași, casete de atenționare, ștampile, grafice, semnături, câmpuri de completat, cod, taste, ceas…); 26 de ansambluri; 49 de forme, 24 de linii, 29 de chenare, 636 de pictograme (inclusiv martori de bord și piese auto); tabele, imagini, desen liber, straturi |
| **Coduri** | QR (3 aspecte), Micro QR, Data Matrix, Aztec, PDF417, EAN-13/8, UPC-A, Code 128/39, ITF-14, Codabar, markere AR (ArUco original, 0–1023) |
| **Șabloane** | 207 gata făcute, în 17 categorii (casă, bucătărie, mașină, programator, server și rețea, manager, întâlniri, birou, magazin, copii…), plus ale tale; cu căutare |
| **Generatoare** | 75, pe categorii: fișe de comenzi (Git, Vim, Docker, SQL, regex…), parole, tichete, etichete de porturi, SWOT, Eisenhower, Gantt, RACI, OKR, agendă, pontaj, deviz, meniu, buget, treburi, tratamente, itinerar, 18 liste gata făcute, matematică, sudoku etc.; plus QR pentru Wi-Fi, contact, WhatsApp, eveniment |
| **Convertoare** | PDF clar (vezi mai jos), text/Markdown, CSV, imagini, fonturi proprii, salvare ca PDF, Morse, Braille, binar și altele |
| **Pagină** | rolă continuă, etichete fixe, rotunde, banner culcat, poster pe mai multe fâșii, mai multe foi diferite în același proiect |
| **Tipărire** | materiale (hârtie, autocolant, fotografie, proprii), căldură, viteză, copii, serii, linii de tăiere, test de căldură, consolă |

### PDF-uri clare

*Convertoare → PDF clar pe rolă* arată din start cum iese pagina și câtă hârtie consumă. Sunt trei moduri:

- **Text mărit**: scoate textul din PDF și îl așază din nou pe 48 mm, la mărimea aleasă. Cel mai ușor de citit; pierde imaginile și tabelele complicate.
- **Pe rânduri**: pagina rămâne cum e, culcată de-a lungul rolei, tăiată în benzi printre rânduri. Potrivit pentru facturi, tabele și documente scanate.
- **Toată pagina**: pe 1–4 fâșii lipite una lângă alta. Potrivit pentru AWB-uri, bilete și planuri.

Se pot alege paginile, o zonă din pagină, rotirea și grosimea literelor. PDF-urile cu parolă merg și ele. Totul se prelucrează în browser; fișierul nu pleacă nicăieri.

### Notiță rapidă, idei și teste

- **Notiță rapidă**: scrii sau dictezi, alegi mărimea și tipărești, fără să atingi proiectul deschis. Dictarea folosește serviciul de voce al browserului.
- **Ce poate MX06**: listă de idei care deschide direct șablonul potrivit (ghirlandă cu litere, zar, joc de memorie, cartonașe, etichete mici din listă, poster, banner).
- **Repetă ultima**, **Test de viteză** și **Test complet** (margini, puncte arse, text minim, coduri, griuri) sunt la *Tipărire*.
- Înainte de fiecare lucrare aplicația întreabă imprimanta dacă are hârtie și capacul închis, iar la final verifică din nou.

MX06 are capul de 384 de puncte (48 mm) și tipărește doar negru. Comanda ei de avans are un defect cunoscut, de aceea hârtia se scoate prin linii goale. Modelul se recunoaște după numele Bluetooth. Numele interne de stocare au rămas `mx05`, ca să nu se piardă proiectele salvate.

### Mașină

Categoria *Mașină* există la Elemente, Șabloane și Generatoare: etichetă de schimb de ulei (calculează următorul), termene RCA/ITP/rovinietă, plan de revizii, fișă de service, consum real din alimentări, cost drum împărțit la persoane, cost pe an, încărcare electrică, etichete și decodor de anvelope, siguranțe, martori de bord, coduri OBD-II, pornire cu cabluri, disc de parcare, foaie de parcurs, fișă de accident, predare-primire cu schița loviturilor. Intervalele și sumele inițiale sunt exemple; pentru mașina ta contează manualul ei.

### Câmpuri automate

Merg în orice text sau cod: `{data}`, `{data+30}` (zile), `{data+6l}` (luni), `{data+1a}` (ani), `{data+30:LL.AAAA}` (format), `{ora}`, `{zi}`, `{luna}`, `{an}`, `{nr}` (numărul din serie) și `{Coloană}` din tabelul CSV încărcat.

### Hârtie și autocolant

Fiecare material își ține minte căldura, viteza și spațierile. La o rolă nouă rulează **Tipărire → Test de căldură**, alege treapta cu text negru și cod citibil, apoi *Salvează materialul*. Valorile inițiale sunt puncte de pornire. Aplicația nu detectează spațiul dintre etichetele pretăiate: pune formatul exact al etichetei și distanța dintre ele la *Spațiu între bucăți*.

## Structură

- `js/protocol.js` cadrele `51 78`, `js/ble.js` conexiunea, controlul fluxului și oprirea
- `js/raster.js` tramare, rotire, împachetare; `js/elements.js`, `js/codes.js`, `js/generators.js`, `js/gens-*.js` (cu `js/kit.js`) desenul
- `js/doc.js` compunerea paginii și a lucrării; `js/stage.js`, `js/props.js`, `js/add.js`, `js/main.js` interfața
- `js/blocks.js`, `js/templates.js`, `js/templates-more.js`, `js/templates-car.js`, `js/templates-extra.js` ansambluri și șabloane; `js/pdf.js` import și export PDF
- `js/quick.js` notița rapidă și ideile
- `tools/vendor.mjs` regenerează fonturile și pictogramele (cele auto proprii sunt în `tools/icons-auto.json`)

Nu există pas de compilare. Protocolul urmează implementarea publică (CC0) din [Cat-Printer](https://github.com/NaitLee/Cat-Printer). Biblioteci incluse: [bwip-js](https://github.com/metafloor/bwip-js) (MIT), [PDF.js](https://github.com/mozilla/pdf.js) (Apache 2.0, cu fonturile standard Foxit și Liberation), [Lucide](https://lucide.dev) (ISC), fonturi Google Fonts (OFL, prin Fontsource).
