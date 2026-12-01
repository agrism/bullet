# Pilns darba plāns: `bullet.legal` statiskā HTML vietne + GitHub + Cloudflare Pages

Šis dokuments apraksta pilnu ciklu no nulles līdz produkcijai: `https://bullet.legal` pārbūve uz maksimāli ātru statisku HTML/CSS/JS vietni, koda glabāšana GitHub repozitorijā (`https://github.com/agrism/bullet`), automātiska publicēšana **Cloudflare Pages (Free plāns)**, domēna pārcelšana bez dīkstāves un sagatavošana atsevišķam kontaktformas backendam.

---

## 1. Esošās vietnes (`https://bullet.legal`) audits

- **Pašreizējā platforma:** WordPress uz Apache (tēma `ecomstrive-new`, Yoast SEO, Contact Form 7, Complianz GDPR, GTM `GTM-WLX8SJKL`, `Inter` fonts, Swiper).
- **Valodas:** publiski aktīva tikai `lv-LV` versija (`/en/` un `/ru/` pāradresē uz `/`).
- **Vizuālā palete (no esošā CSS):** `#242166` (tumši zila/indigo), `#ff6211` (oranžs akcents), `#edf2ff` (gaiši zils fons), `#313131` / `#667085` (teksta neitrālie toņi), `#fff`.
- **Lapu apjoms (~29 lapas):**
  - **8 galvenās lapas:** `/` (Sākums), `/darbibas-jomas/`, `/juridiskie-pakalpojumi/`, `/zverinati-advokati/`, `/par-mums/`, `/aktualitates/`, `/kontakti/`, `/privatuma-politika/` *(piezīme: formā esošā saite `/privacy` šobrīd pāradresē uz `/` — pārbūvē labosim uz `/privatuma-politika/`)*.
  - **6 darbības jomas:** Kriminālprocess, Komerctiesības, Tiesvedība, Maksātnespēja, Imigrācija, Nekustamais īpašums.
  - **9 juridiskie pakalpojumi:** Aizstāvība kriminālprocesā, Maksātnespējas process, Komercstrīdu risināšana, Reiderisma novēršana, Darījumu vadība, Juridisko dokumentu sagatavošana, Krīzes vadība, Imigrācijas jautājumu risināšana, Juridiskā palīdzība un konsultācijas.
  - **3 advokātu profili:** Kārlis Zunde, Uldis Lapiņš, Māris Bertmanis.
  - **3 aktualitāšu raksti:** Advokatūras dienas, atjaunotā mājaslapa, Delfi.lv publikācija.
- **Kontaktinformācija:**
  - *Zvērinātu advokātu birojs "BULLET", SIA* (Reģ. Nr. `50203377471`)
  - Rīga: Brīvības iela 43, LV-1010 | Jelgava: Atmodas iela 19, LV-3007
  - Tālrunis: `+371 27 484 000` | 24/7 SOS: `+371 2776 7373` | E-pasts: `welcome@bullet.legal`
- **Kontaktformas lauki (`/kontakti/`):**
  - `your-name` (Vārds, uzvārds — obligāts)
  - `your-email` (E-pasts — obligāts)
  - `your-tel` (Tālrunis — neobligāts)
  - `tema-select` (Temats: *Vēlos on-line konsultāciju*, *Krimināllieta*, *Tiesvedība*, *Komerclieta*, *Maksātnespēja, bankrots*, *Cits*)
  - `your-message` (Ziņa)
  - `acceptance-271` (Piekrišana privātuma politikai)

---

## 2. Apstiprinātie lēmumi un ātrdarbības arhitektūra

- **Galvenais mērķis — maksimāla lapas ātrdarbība (Core Web Vitals / Lighthouse 95–100):** tīrs statisks HTML no Cloudflare Edge CDN bez WordPress, PHP, datubāzes un liekiem skriptiem.
- **Dizains un saturs:** `1:1` tuvu esošajam `bullet.legal` izskatam, visas ~29 lapas, tikai `LV` valoda.
- **Ģenerators:** viegls pašu **Node.js build skripts (`scripts/build.mjs`)** bez smagiem freimworkiem (`src/` → `dist/`).
- **Attēlu optimizācija (lokāli ar `sips`, `cwebp`, `avifenc`):**
  - Atsakāmies no `2560px` JPG failiem; ģenerējam tikai vajadzīgos izmērus (`480w`, `800w`, `1280w`, Hero `1600w`) formātos **AVIF** un **WebP** (`<picture>` ar `srcset` + `width`/`height`).
  - SVG logotipus/ikonas iztīrām; mazās UI ikonas liekam inline HTML.
  - Hero LCP attēlam: `fetchpriority="high"` + `<link rel="preload">`; pārējiem `loading="lazy"` + `decoding="async"`.
- **Zero-bloat CSS/JS un fonti:**
  - Bez jQuery, Foundation, Swiper vai CF7 — tīrs, minimāls CSS + viegls *vanilla JS* (mobilā izvēlne, viegls karuselis, kontaktforma, GDPR banneris).
  - `Inter` fonts pašmitināts (`woff2`) ar `preload` un `font-display: swap`.
  - GTM (`GTM-WLX8SJKL`, ja saglabājam) ielādējam asinhroni tikai pēc sīkdatņu piekrišanas.

---

## 3. Projekta mapju struktūra (`/Users/agrismarkus/code1/bullet`)

```text
bullet/
├── .github/
│   └── workflows/
│       └── deploy.yml         # GitHub Actions: build dist/ + deploy uz Cloudflare Pages
├── .gitignore                 # ignorē dist/, raw-assets/, node_modules/
├── DARBA_PLANS.md
├── package.json               # ērta palaišana: npm run build / npm run preview
├── functions/
│   └── api/
│       └── contact.js         # Cloudflare Pages Function: Turnstile + Resend e-pasts
├── scripts/
│   ├── build.mjs              # saliek partials + pages -> dist/ + sitemap.xml
│   └── optimize-images.sh     # sips + cwebp + avifenc lokālai bilžu apstrādei
├── raw-assets/                # oriģinālie lejuplādētie JPG/PNG (netiek likti dist/)
├── src/
│   ├── layouts/
│   │   └── base.html          # kopējais HTML karkass (<head>, meta, header, footer)
│   ├── partials/
│   │   ├── header.html
│   │   ├── footer.html
│   │   ├── cta.html
│   │   └── cookie-banner.html
│   ├── data/
│   │   └── site.json          # kontakti, navigācija, pakalpojumu/jomu/advokātu saraksti
│   ├── pages/                 # katras lapas saturs un meta dati
│   ├── assets/
│   │   ├── css/               # tīrs, viegls CSS
│   │   ├── js/                # main.js, contact.js, consent.js
│   │   ├── fonts/             # pašmitinātais Inter (.woff2)
│   │   └── img/               # jau optimizētie .avif, .webp, .svg, faviconi
│   ├── _headers               # Cloudflare Pages kešošanas un drošības galvenes
│   ├── _redirects             # 301 pāradresācijas (piem., /privacy -> /privatuma-politika/)
│   └── robots.txt
└── dist/                      # UZĢENERĒTAIS gatavais statiskais saits (gatavs deploy)
    ├── index.html
    ├── kontakti/index.html
    ├── darbibas-jomas/...
    ├── juridiskie-pakalpojumi/...
    ├── zverinati-advokati/...
    ├── assets/...
    ├── sitemap.xml
    ├── robots.txt
    ├── _headers
    └── _redirects
```

---

## 4. GitHub un GitHub Actions plūsma (`https://github.com/agrism/bullet`)

1. **Inicializācija lokāli:**
   - `git init -b main`
   - Pievienot `.gitignore` (`.DS_Store`, `dist/`, `raw-assets/`, `node_modules/` — GitHub glabā tīru `src/` + optimizētos `src/assets/img/` un `scripts/`).
   - Pievienot remote: `git remote add origin https://github.com/agrism/bullet.git`.
2. **Build un deploy ar GitHub Actions (`.github/workflows/deploy.yml`):**
   - Pie katra `git push` uz `main` (un Pull Request pārbaudēm):
     1. GitHub Actions izpilda `node scripts/build.mjs`, izveidojot gatavo `dist/` mapi (plus veic HTML/saišu pārbaudi).
     2. GitHub Actions ar oficiālo `cloudflare/wrangler-action` (`wrangler pages deploy dist --project-name=bullet`) uzreiz publicē `dist/` uz Cloudflare Pages (*Direct Upload*).
   - **Plusi:** `dist/` nepiesārņo Git vēsturi, nepatērē Cloudflare build minūtes, un CI vidē varam pievienot jebkādas papildu pārbaudes (piem., bojāto saišu vai Lighthouse pārbaudi).
   - **Nepieciešamie GitHub Secrets (vienreizējs solis):** `CLOUDFLARE_API_TOKEN` (ar *Cloudflare Pages: Edit* tiesībām) un `CLOUDFLARE_ACCOUNT_ID`.
3. **Preview vide pirms publicēšanas:**
   - Izmaiņas taisām zarā (piem., `git checkout -b feat/new-article`) -> Pull Request -> GitHub Actions publicē unikālu **Preview URL** (`<branch>.bullet.pages.dev`), kur var visu pārbaudīt pirms apvienošanas (`merge`) ar `main`.

---

## 5. Cloudflare Pages (Free plāns) un domēna `bullet.legal` pārcelšana

### 5.1. Cloudflare Pages projekta izveide (Direct Upload priekš GitHub Actions)
1. Cloudflare Dashboard -> **Workers & Pages** -> **Create** -> **Pages** -> **Direct Upload** (projekta nosaukums, piem., `bullet`).
2. Izveidot API tokenu (**My Profile -> API Tokens -> Create Token**) ar `Account -> Cloudflare Pages -> Edit` tiesībām un nokopēt `Account ID`.
3. GitHub repozitorijā `agrism/bullet` (**Settings -> Secrets and variables -> Actions**) pievienot `CLOUDFLARE_API_TOKEN` un `CLOUDFLARE_ACCOUNT_ID`.
4. Pēc pirmā GitHub Actions palaidiena saņemsiet testa adresi `https://bullet.pages.dev`, kur pārbaudīt visu lapu, ātrdarbību un saites vēl pirms vecās lapas aiztikšanas.

### 5.2. Testa / pierādījuma vide (`*.pages.dev` un `bullet.kilograms.lv` no Hetzner)
Kamēr `bullet.legal` vēl netiek aiztikts, ātrdarbības pierādīšanai var izmantot gan noklusēto `https://bullet.pages.dev`, gan apakšdomēnu `bullet.kilograms.lv` no Hetzner, **nepārceļot** pašu `kilograms.lv`:
1. Cloudflare Pages projektā -> **Custom domains** -> pievienot `bullet.kilograms.lv`.
2. Hetzner DNS panelī pievienot Cloudflare norādītos ierakstus:
   - `CNAME` ieraksts: `bullet` -> `bullet.pages.dev`
   - `TXT` verifikācijas ieraksts (ko parāda Cloudflare Pages domēna pievienošanas brīdī, ja `kilograms.lv` NS paliek pie Hetzner).
3. Cloudflare automātiski izsniegs SSL sertifikātu tieši apakšdomēnam `bullet.kilograms.lv`, savukārt viss pārējais `kilograms.lv` paliek neskarts uz Hetzner servera.
4. **Svarīgi testa periodā:** staging/testa vidē turam `<meta name="robots" content="noindex, nofollow">` un `_headers` ar `X-Robots-Tag: noindex` (konfigurējams ar `SITE_URL` / `IS_STAGING` slēdzi iekš `build.mjs`), lai Google neindeksētu testa kopiju kā dublikātu pret `bullet.legal`.

### 5.3. Bezmaksas plāna iespējas un limiti
- Neierobežots statisko lapu trafiks (*bandwidth*) un pieprasījumi.
- Līdz 500 buildiem mēnesī (pilnīgi pietiekami).
- Automātisks SSL/TLS sertifikāts, HTTP/3, Brotli kompresija.
- `_headers` nodrošina `Cache-Control: public, max-age=31536000, immutable` priekš `/assets/*` un drošības galvenes (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`).

### 5.4. Domēna `bullet.legal` pārcelšana bez dīkstāves (*Zero-downtime cutover*)
1. **Pirms DNS maiņas — obligātā pārbaude:** pierakstīt visus esošos DNS ierakstus pašreizējā DNS turētājā (īpaši `MX`, `TXT` / SPF / DKIM / DMARC ierakstus, lai nepārtrūktu `@bullet.legal` e-pasta darbība!).
2. Pievienot `bullet.legal` Cloudflare kontā (Free plāns) -> Cloudflare noskenēs DNS ierakstus -> **manuāli pārbaudīt, vai visi `MX` un `TXT` ieraksti sakrīt 1:1** (e-pasta ierakstiem jābūt *DNS only* — pelēks mākonītis!).
3. Nomainīt domēna `bullet.legal` vārdu serverus (*Nameservers*) pie reģistratora uz Cloudflare piešķirtajiem NS.
4. Cloudflare Pages projekta sadaļā **Custom domains** pievienot `bullet.legal` un `www.bullet.legal` (Cloudflare pats sakārtos CNAME uz `.pages.dev` un izsniegs SSL).
5. Iestatīt `www.bullet.legal` -> `301` pāradresāciju uz `bullet.legal` (ar Cloudflare Bulk Redirects vai Page Rule).
6. Cloudflare SSL/TLS iestatīt uz **Full (strict)** + ieslēgt **Always Use HTTPS**.
7. Veco WordPress hostingu atslēgt tikai tad, kad ir pārbaudīts, ka jaunā lapa un e-pasts strādā nevainojami.

---

## 6. Kontaktforma: Cloudflare Pages Function + Turnstile + Resend (Apstiprinātais 1. variants)

Kontaktforma darbojas tajā pašā Cloudflare Pages bezmaksas plānā bez atsevišķa servera un bez CORS problēmām:
- **Endpoints uz tā paša domēna:** `/api/contact` (fails `functions/api/contact.js`, tiek deployots kopā ar `dist/` caur `wrangler pages deploy dist`; bezmaksas plānā līdz 100 000 pieprasījumiem dienā).
- **Frontends (`assets/js/contact.js`):**
  - Nosūta `POST /api/contact` ar JSON (`name`, `email`, `phone`, `topic`, `message`, `consent`, `pageUrl`, `turnstileToken` un slēptais *honeypot* lauks).
  - Klienta puses validācija, pogas bloķēšana sūtīšanas laikā, skaidrs veiksmes/kļūdas paziņojums (ar norādi uz `welcome@bullet.legal` un `+371 27 484 000`, ja piegāde neizdodas).
- **Backends (`functions/api/contact.js`):**
  - Pārbauda *honeypot* un verificē **Cloudflare Turnstile** tokenu (bezmaksas anti-spam bez CAPTCHA luksoforiem).
  - Validē obligātos laukus (`name`, `email`, `consent`).
  - Nosūta e-pastu caur **Resend REST API** (`fetch`, bez ārējām bibliotēkām; bezmaksas plānā līdz 3 000 e-pastiem mēnesī / 100 dienā), ar `Reply-To` uz iesniedzēja e-pastu.
- **Vides mainīgie / Secrets iekš Cloudflare Pages:**
  - `RESEND_API_KEY` — Resend API atslēga
  - `CONTACT_TO` — saņēmēja e-pasts (piem., testā jūsu e-pasts, produkcijā `welcome@bullet.legal`)
  - `CONTACT_FROM` — verificētā sūtītāja adrese (testā `onboarding@resend.dev` vai `noreply@send.kilograms.lv`, produkcijā `noreply@send.bullet.legal`)
  - `TURNSTILE_SECRET_KEY` — Cloudflare Turnstile slepenā atslēga
- **Ieguvumi:** darbojas jau testā uz `bullet.pages.dev` un `bullet.kilograms.lv` (vēl pirms `bullet.legal` DNS pārslēgšanas), nodrošina advokātu biroja datu kontroli (dati nepaliek svešos formu servisos) un augstu piegādājamību (DKIM/SPF).

---

## 7. Secīgais izpildes plāns (Fāzes)

### 1. fāze — Projekta karkass, Git un rīki
- [x] Inicializēt Git repozitoriju (`/Users/agrismarkus/code1/bullet`), izveidot `.gitignore`, `package.json`.
- [x] Izveidot mapju struktūru (`src/`, `scripts/`, `raw-assets/`, `dist/`).
- [x] Uzrakstīt `scripts/build.mjs` (layout + partials + data + pages + automātiska `sitemap.xml` ģenerēšana + HTML minifikācija).
- [x] Uzrakstīt `scripts/optimize-images.sh` (`sips` + `cwebp` + `avifenc`).
- [x] Sagatavot `.github/workflows/deploy.yml` (GitHub Actions: `build` + `wrangler pages deploy dist`).

### 2. fāze — Resursu lejupielāde un optimizācija
- [x] Lejupielādēt visus attēlus, SVG logotipus/ikonas un faviconus no esošās `bullet.legal` lapas uz `raw-assets/`.
- [x] Palaist `optimize-images.sh` — saražot `AVIF` + `WebP` variantus iekš `src/assets/img/`.
- [x] Lejupielādēt pašmitinātos `Inter` `.woff2` fontus uz `src/assets/fonts/`.

### 3. fāze — Bāzes dizains (`1:1`) un sākumlapa
- [x] Izveidot vieglu, strukturētu CSS (`src/assets/css/style.css`) pēc esošā `bullet.legal` izskata (`#242166`, `#ff6211`, `#edf2ff`, tipogrāfija, tīkls, kartītes, header, footer).
- [x] Izveidot kopējos komponentus (`header.html`, `footer.html`, `cta.html`, `cookie-banner.html`).
- [x] Uzrakstīt vieglu `vanilla JS` (`main.js` mobilajai izvēlnei un scroll galvenei; `consent.js` sīkdatnēm).
- [x] Uztaisīt sākumlapu (`index.html`) un vizuāli salīdzināt ar esošo `bullet.legal`.

### 4. fāze — Visu 29 lapu saturs un kontaktforma
- [x] Pārnest 8 galvenās lapas (ieskaitot `/kontakti/` un `/privatuma-politika/`).
- [x] Pārnest 6 darbības jomas (`/darbibas-jomas/...`).
- [x] Pārnest 9 juridiskos pakalpojumus (`/juridiskie-pakalpojumi/...`).
- [x] Pārnest 3 advokātu profilus (`/zverinati-advokati/...`) un 3 aktualitāšu rakstus.
- [x] Implementēt `contact.js` (validācija, `fetch('/api/contact')`, honeypot, Turnstile) un `functions/api/contact.js` (Turnstile verifikācija + Resend API sūtīšana).

### 5. fāze — Cloudflare konfigurācija un ātrdarbības audits
- [x] Izveidot `_headers`, `_redirects` (`/privacy` -> `/privatuma-politika/`, `/contacts` -> `/kontakti/` u.c.), `404.html` un `robots.txt`.
- [x] Uzģenerēt `dist/` un pārbaudīt `sitemap.xml`, visas iekšējās saites un resursus (`scripts/check-site.mjs`: `30` HTML faili, `0` kļūdu).
- [x] Veikt ātrdarbības un resursu salīdzinājumu pret esošo `bullet.legal` lapu.

### 6. fāze — GitHub Actions, testa domēns (`kilograms.lv`) un `bullet.legal` publikācija
- [ ] Izveidot Cloudflare Pages projektu (*Direct Upload*) un ielikt `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` iekš GitHub Secrets.
- [ ] Push uz `https://github.com/agrism/bullet` un pārbaudīt automātisko GitHub Actions build + deploy uz `*.pages.dev`.
- [ ] Pieslēgt `bullet.kilograms.lv` (CNAME + TXT Hetzner DNS panelī, ar `noindex` ieslēgtu) un veikt salīdzinošo PageSpeed / ātrdarbības testu pret `bullet.legal`.
- [ ] Kad rezultāts pierādīts: izslēgt `noindex` (pārslēgt `SITE_URL=https://bullet.legal`), pārnest `bullet.legal` DNS uz Cloudflare (saglabājot `MX`/`TXT` e-pasta ierakstus!) un pieslēgt Custom Domain.
- [ ] Izveidot Resend kontu un Cloudflare Turnstile widgetu, ielikt `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM`, `TURNSTILE_SECRET_KEY` iekš Cloudflare Pages Environment Variables un veikt gala E2E formas pārbaudi.
