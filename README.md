# ⚡ Salama – oma Tesla-kojelauta ja kauko-ohjain

Salama on selaimessa toimiva Tesla-sovellus, joka pyörii ilmaiseksi **GitHub Pagesissa**.
Se käyttää Teslan virallista **Fleet API:a**, ja komennot allekirjoitetaan omalla avaimellasi
Teslan **Vehicle Command Protocolilla**, kuten uudet autot vaativat. Omaa palvelinta tai
tietokantaa ei tarvita, vain pieni ilmainen Cloudflare Worker välittämään kutsut.

> Kokeile heti: avaa sivu ja valitse **Kokeile demoa**. Demo käyttää simuloitua autoa, eikä se
> tarvitse Tesla-tiliä.

## Ominaisuudet

| Osio | Mitä voi tehdä |
|---|---|
| **Koti** | Auto ylhäältä päin omalla värillään (ovet, luukut, ikkunat, latauskaapeli, rengaspaineet, istuinlämmitys lasikaton läpi), tilasymbolit, akku ja toimintamatka, pikatoiminnot, media ja sijainti |
| **Ilmasto** | Ilmastointi päälle ja pois, lämpötila, istuinlämmitys (myös takana), istuintuuletus, rattilämmitys, automaattinen istuin- ja rattilämmitys, max-sulatus, pidä päällä- / koira- / leiritila, bioase-suoja, ylikuumenemissuoja (tila ja lämpötila), esilämmitysaikataulut |
| **Lataus** | Aloitus ja lopetus, latausluukku, latausraja, latausvirta, vakio- tai maksimilataus, ajastettu lähtö (esilämmitys ja yösähkö), latausaikataulut, lähimmät Superchargerit ja navigointi niille |
| **Sää ja lähtö** | Sääennuste auton sijaintiin ja lähtöhetkelle, esilämmityssuositus pakkasen mukaan (kesto, max-sulatus, istuin- ja rattilämmitys), esilämmityksen ajastus autoon ja *Lämmitä nyt* yhdellä napautuksella (Open-Meteo) |
| **Älylataus** | Hakee pörssisähkön tuntihinnat, laskee halvimman latausikkunan ennen lähtöaikaa ja tallentaa sen latausaikatauluksi suoraan autoon. **Hintavahti** tarkistaa hinnat muutaman kerran päivässä ja tallentaa halvat tunnit autoon latausaikatauluiksi oman ehtosi mukaan (halvimmat tunnit ennen lähtöä tai hintaraja) |
| **Kartta** | Auton sijainti ja suunta, osoitteen tai karttapisteen lähetys auton navigaattoriin, lähin Supercharger, HomeLink |
| **Turva** | Lukitus, etu- ja takaluukku, ikkunat, kattoluukku, Cybertruckin lavakate, vartiotila, vierastila, valet-tila, PIN ajamiseen, nopeusrajoitin, avaimeton ajo |
| **Kohtaukset** | Useita komentoja yhdellä napautuksella: *Lähtövalmis*, *Pysäköinti*, *Pitkälle matkalle* ja *Koira autoon*. Ne toimivat myös pikalinkkeinä (`?scene=lahto`) kotinäytölle tai iPhonen Pikakomentoihin |
| **Tilastot** | Ajetut km, kulutus (Wh/km), seisontakulutus, lataukset, toimintamatka 100 %:lla, akun varaus ja Supercharger-kulut. Historia tallentuu selaimeen ja on vietävissä CSV:nä |
| **Lisää** | Käyttöönotto-ohjattu, auton nimeäminen ja väri, virransäästö, lisävarustevirta, Boombox, lapsilukko, käyttäjätietojen poisto, ohjelmistopäivitysten ajastus, **kaikki Fleet API -tietohaut** (huolto, hälytykset, kuljettajat, takuu, lataushistoria, varusteet…), **komentokonsoli** (kaikki noin 80 komentoa) ja **REST-konsoli** |

Lisäksi mukana ovat tumma ja vaalea teema, mobiilinäkymä (voi lisätä kotinäytölle), automaattinen
herätys komentoa lähetettäessä, nukkuvan auton välimuistitiedot ja suomenkielinen käyttöliittymä.

## Miten se toimii

```
Selain (GitHub Pages: <käyttäjä>.github.io/salama/)
  │   komennot allekirjoitetaan selaimessa omalla avaimella (ECDH P-256 + HMAC-SHA256)
  ▼
Oma Cloudflare Worker (CORS-välityspalvelin, ilmainen)
  ├─► auth.tesla.com / fleet-auth…        kirjautuminen (OAuth 2.0 + PKCE)
  ├─► fleet-api.prd.eu.vn.cloud.tesla.com  tiedot (REST) ja allekirjoitetut komennot (signed_command)
  │                                        → auto tarkistaa allekirjoituksen virtuaaliavainta vasten
  ├─► api.porssisahko.net / api.spot-hinta.fi   pörssisähkön hinnat (jos selain ei saa niitä suoraan)
  └─► api.open-meteo.com                     sääennuste (jos selain ei saa sitä suoraan)

<käyttäjä>.github.io/.well-known/appspecific/com.tesla.3p.public-key.pem  ← Tesla lukee julkisen avaimen
```

* **Tunnukset, avain ja ajohistoria ovat vain omassa selaimessasi** (`localStorage`). Kutsut kulkevat
  oman Workerisi kautta Teslalle. Lisäksi sovellus hakee sähkön hinnat ja OpenStreetMapin karttakuvat.
* Teslan kirjautumispalvelin ei salli selaimen suoria kutsuja (CORS), joten Worker on pakollinen.
  Worker välittää pyyntöjä vain Teslan ja hintapalveluiden palvelimille ja vain sinun sivultasi.
* Komentojen allekirjoitus (`js/vcp.js`) noudattaa Teslan virallista SDK:ta
  ([teslamotors/vehicle-command](https://github.com/teslamotors/vehicle-command)). Se on testattu
  Teslan oman Go-verifierin kanssa: kaikki 77 allekirjoitettua komentoa, istunnon uudelleensynkronointi
  sekä salatut vastaukset (`tests/run.sh`).

## Oma kopio ystävälle

Jokainen tarvitsee oman kopion, oman sovelluksen Teslan kehittäjäportaalissa ja oman avaimen.
Avaimia tai tunnuksia ei voi jakaa.

1. Tee tästä reposta oma kopio GitHubissa: **Fork** (tai *Use this template*). Repon nimeksi käy
   esimerkiksi `salama`.
2. Seuraa alla olevaa käyttöönottoa ja korvaa `<käyttäjä>` omalla GitHub-tunnuksellasi.

## Käyttöönotto (noin 30 minuuttia)

Tarvitset GitHub-tilin, Tesla-tilin (auton omistaja), ilmaisen Cloudflare-tilin ja puhelimen,
jossa on Tesla-sovellus.

### 1. GitHub Pages (kaksi repoa)

**a) Sovellus**: repo, esim. `salama` → `https://<käyttäjä>.github.io/salama/`

* Avaa reposta **Settings → Pages → Deploy from a branch → `main` / `(root)` → Save**.

**b) Julkinen avain**: repo, jonka nimi on tarkalleen **`<käyttäjä>.github.io`**

Tesla hakee julkisen avaimen aina **verkkotunnuksen juuresta**:
`https://<käyttäjä>.github.io/.well-known/appspecific/com.tesla.3p.public-key.pem`.
Juureen voi julkaista vain repo, jonka nimi on `<käyttäjä>.github.io`. Muiden repojen sivut
(esim. `/zen/` tai `/salama/`) toimivat silti normaalisti, vaikka tällainen repo on olemassa.

* Luo repo `<käyttäjä>.github.io` (Public, tyhjä).
* Ota siitäkin Pages käyttöön samalla tavalla.
* Avaintiedosto lisätään tähän repoon vaiheessa 4. Lisää samalla tyhjä tiedosto `.nojekyll`. Ilman
  sitä GitHub ei julkaise `.well-known`-kansiota.

> Jos sovellus on suoraan `<käyttäjä>.github.io`-repossa, kaikki menee samaan repoon.

### 2. Sovellus Teslan kehittäjäportaalissa

Luo sovellus osoitteessa [developer.tesla.com](https://developer.tesla.com):

* **Sovelluksen nimi**: esim. `Salama`
* **Kuvaus** (enintään 150 merkkiä), esim.:
  `Personal web dashboard and remote control for my own Tesla. Shows vehicle status and sends signed commands via Fleet API.`
* **Käyttötarkoitus**, esim.:
  `Non-commercial personal use only. I am the sole user and I only access my own vehicle. Tokens and keys are stored only in my own browser; no data is collected or shared.`
* **OAuth grant types**: Authorization Code ja Client Credentials
* **Allowed Origin**: `https://<käyttäjä>.github.io` (ilman kauttaviivaa lopussa)
* **Redirect URI**: `https://<käyttäjä>.github.io/salama/` (täsmälleen sovelluksen osoite, kauttaviiva lopussa)
* **Scopes**: Vehicle Information, Vehicle Location, Vehicle Commands, Vehicle Charging Management
* **Laskutustiedot**: valinnainen (katso *Hyvä tietää*)

Kopioi **Client ID** ja **Client Secret** talteen. Älä lisää niitä repoon.

### 3. Cloudflare Worker (CORS-välityspalvelin)

Selaimessa, noin 5 minuuttia:

1. Kirjaudu [dash.cloudflare.com](https://dash.cloudflare.com). Ilmainen tili riittää.
2. **Workers & Pages → Create → Start with Hello World**, anna nimeksi esim. `salama-proxy` → **Deploy**.
3. **Edit code**: poista kaikki ja liitä tilalle tiedoston [`worker/cors-proxy.js`](worker/cors-proxy.js)
   sisältö → **Deploy**.
4. **Settings → Variables and Secrets → Add**:
   * Key: `ALLOWED_ORIGINS`
   * Value: `https://<käyttäjä>.github.io` (ilman kauttaviivaa ja ilman `/salama`-osaa)
   * Type: Text → **Deploy**
5. Kopioi Workerin osoite, joka on muotoa `https://salama-proxy.<tunnus>.workers.dev`.

<details><summary>Vaihtoehto komentoriviltä (wrangler)</summary>

```bash
cd worker
# muokkaa wrangler.toml: ALLOWED_ORIGINS = "https://<käyttäjä>.github.io"
npx wrangler deploy
```
</details>

> Jos päivität Salaman uuteen versioon, liitä tarvittaessa myös uusin `worker/cors-proxy.js`
> Workeriin. Esimerkiksi pörssisähkön hintapalvelut ja sääpalvelu lisättiin Workeriin myöhemmin.

### 4. Loput tehdään sovelluksessa: Lisää → Käyttöönotto

1. **Asetukset**: syötä Client ID ja Client Secret, valitse alueeksi **Eurooppa**, liitä Workerin
   osoite kenttään **CORS-välityspalvelin** → **Tallenna**. Redirect URI ja Domain täyttyvät
   automaattisesti.
2. **Luo avainpari** → **Lataa julkinen avain**. Lisää tiedosto `<käyttäjä>.github.io`-repoon
   polkuun `.well-known/appspecific/com.tesla.3p.public-key.pem`. GitHubin selainkäyttöliittymässä:
   *Add file → Create new file*, kirjoita koko polku nimeksi ja liitä sisältö.
   Odota minuutti: sovellus näyttää **"julkaistu ja täsmää ✓"**.
3. **Rekisteröi nyt**. Tämä tehdään kerran, ja Tesla liittää julkisen avaimen sovellukseesi.
   Vaihtoehtoisesti voit ajaa omalla koneellasi skriptin:
   ```bash
   CLIENT_ID=... CLIENT_SECRET=... DOMAIN=<käyttäjä>.github.io ./scripts/register-partner.sh
   ```
4. **Kirjaudu Tesla-tilillä** ja hyväksy kaikki oikeudet.
5. **Lisää virtuaaliavain autoon**: avaa `https://tesla.com/_ak/<käyttäjä>.github.io`
   puhelimella, jossa on Tesla-sovellus, ja hyväksy avain avainkortilla autossa.
6. **Testaa yhteys**. Kokeile sitten jotain vaaratonta, esimerkiksi **Vilkuta valoja**.

> **Vie yksityinen avain talteen** (Käyttöönotto → *Vie yksityinen avain*). Tarvitset sitä, kun
> haluat käyttää sovellusta toisella laitteella (*Tuo avain* ja kirjautuminen). **Älä koskaan lisää
> yksityistä avainta repoon.**

## Ongelmatilanteita

| Oire | Syy ja korjaus |
|---|---|
| *"Selain esti pyynnön (todennäköisesti CORS)"* | CORS-välityspalvelinta ei ole asetettu, osoite on väärin tai Workerin `ALLOWED_ORIGINS` ei täsmää täsmälleen (`https://<käyttäjä>.github.io`) |
| Julkaistu avain *"ei löydy"* | `<käyttäjä>.github.io`-reposta puuttuu Pages tai `.nojekyll`, tai tiedostopolku on väärin |
| Julkaistu avain *"EI täsmää"* | Repossa on eri avain kuin selaimessa. Lataa julkinen avain uudelleen tai tuo oikea yksityinen avain |
| *"Auto ei tunnista tätä avainta"* | Virtuaaliavainta ei ole lisätty autoon (vaihe 4.5), tai avain vaihdettiin sen jälkeen |
| Kirjautuminen palaa virheeseen | Redirect URI ei täsmää kehittäjäportaalin arvoon (kauttaviiva lopussa) |
| Chrome näyttää *"Dangerous site"* | Googlen automaattitarkistus voi pitää Tesla-kirjautumisesta kertovaa sivua kalastelusivuna. Sivu ei kysy salasanaa. Ilmoita virheestä osoitteessa [safebrowsing.google.com/safebrowsing/report_error](https://safebrowsing.google.com/safebrowsing/report_error/). Varoitus ei estä Teslaa lukemasta avainta |
| Pörssisähkön hinnat tai sää eivät lataudu | Päivitä Workerin koodi uusimpaan `worker/cors-proxy.js`-versioon |

## Hyvä tietää

* **Fleet API on maksullinen.** Tesla laskuttaa tietohauista, komennoista ja herätyksistä, mutta
  henkilökohtaisen käytön kuukausittainen ilmaiskiintiö yleensä riittää. Tarkista ajantasainen
  hinnoittelu developer.tesla.comista. Salama säästää kutsuja: se päivittää vain, kun sivu on
  näkyvissä ja auto hereillä, eikä herätä autoa itsestään. Päivitysväli on säädettävissä.
* **Tilastot kertyvät vain, kun sovellus on auki**, ja ne tallentuvat siihen selaimeen. Jatkuva
  tallennus (TeslaMaten tapaan) vaatisi Teslan Fleet Telemetry -suoratoiston ja oman palvelimen.
* **Vanhat Model S/X (ennen 2021)** eivät tue allekirjoitettuja komentoja. Valitse silloin
  asetuksista *Komentotapa → REST*.
* Osa ominaisuuksista riippuu autosta: istuintuuletus, kattoluukku, lavakate, Boombox ja HomeLink.

## Kehitys

Rakennusvaihetta ei ole: pelkkää HTML:ää, CSS:ää ja ES-moduuleja.

```bash
python3 -m http.server 8000     # avaa http://localhost:8000 → Kokeile demoa
./tests/run.sh                  # allekirjoitustesti Teslan virallista verifieriä vastaan (go + node)
```

| Tiedosto | Sisältö |
|---|---|
| `js/vcp.js` | Vehicle Command Protocol: istunto, ECDH, HMAC-allekirjoitus, vastausten purku |
| `js/commands.js` | Kaikki ajoneuvokomennot: REST-parametrit → protobuf |
| `js/api.js` | Fleet API -asiakas, OAuth + PKCE, partner-rekisteröinti |
| `js/keys.js` | Avainten luonti, tuonti ja vienti (WebCrypto, PEM) |
| `js/vehicle.js` | Tietohaut, herätys, komentojen reititys (allekirjoitettu / REST) |
| `js/car.js` | Auton piirros ja tilasymbolit |
| `js/features.js` | Kohtaukset, älylataus ja tilastot |
| `js/spot.js` | Pörssisähkön hinnat ja halvimman latausikkunan laskenta |
| `js/autocharge.js` | Hintavahti: halpojen tuntien automaattinen ajastus autoon hintaehdon mukaan |
| `js/weather.js` | Sääennuste ja esilämmityssuositus |
| `js/history.js` | Paikallinen historia ja tilastolaskenta |
| `js/charts.js` | Kaaviot |
| `js/app.js`, `views.js`, `more.js`, `ui.js` | Käyttöliittymä |
| `js/demo.js` | Simuloitu auto |
| `proto/tesla.json` | Teslan protobuf-määrittelyt protobufjs-muodossa |
| `worker/` | CORS-välityspalvelin (Cloudflare Worker) |
| `scripts/register-partner.sh` | Partner-rekisteröinti komentoriviltä |
| `tests/` | Allekirjoitustesti Teslan virallista verifieriä vastaan |
| `vendor/` | protobufjs (BSD-3) ja Leaflet (BSD-2) |

Salama on itsenäinen harrasteprojekti, eikä se ole Tesla, Inc:n tekemä tai hyväksymä. Kartat:
© OpenStreetMap-tekijät.
