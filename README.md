# esp32s3-flash

Webflasher public pour ESP32-S3, basé sur [`esptool-js`](https://github.com/espressif/esptool-js).

## Fonctionnement

- firmware téléchargé depuis `https://tesla.xbmod.fr/firmware.bin` ;
- adresse de flash fixe : `0x0` ;
- détection et refus des puces qui ne sont pas des ESP32-S3 ;
- flash via Web Serial dans Chrome ou Edge ;
- aucun accès aux eFuses et aucune activation de Secure Boot.

Le serveur qui héberge le `.bin` doit autoriser le téléchargement cross-origin avec CORS, par exemple `Access-Control-Allow-Origin: *`.

## Développement

```bash
npm install
npm run dev
```

Web Serial nécessite une origine sécurisée : HTTPS ou `localhost`.

## Build

```bash
npm run build
```

Le workflow GitHub Actions publie automatiquement `dist` sur GitHub Pages à chaque push sur `main`.

## Limites

Le firmware doit être une image flash complète compatible avec l’écriture à `0x0`. `esptool-js` ne programme pas les eFuses et ne remplace pas `espefuse` ou `espsecure`.
