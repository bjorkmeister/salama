Tesla hakee julkisen avaimen aina verkkotunnuksen juuresta:
`https://<käyttäjä>.github.io/.well-known/appspecific/com.tesla.3p.public-key.pem`

* **Sovellus on alihakemistossa** (esim. `<käyttäjä>.github.io/salama/`): älä laita avainta tähän
  kansioon, koska Tesla ei löydä sitä täältä. Laita se repoon nimeltä `<käyttäjä>.github.io` samaan
  polkuun, ja lisää sinne myös tyhjä `.nojekyll`-tiedosto.
* **Sovellus on suoraan `<käyttäjä>.github.io`-repossa**: lisää `com.tesla.3p.public-key.pem` tähän kansioon.

Julkisen avaimen saat Salaman käyttöönotosta (Lisää → Käyttöönotto → "Lataa julkinen avain").
Älä koskaan lisää mihinkään repoon **yksityistä** avainta.
