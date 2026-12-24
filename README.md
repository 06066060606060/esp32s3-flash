# esp32s3-flash

Public ESP32-S3 web flasher based on [`esptool-js`](https://github.com/espressif/esptool-js).

## Features

- Downloads a remote firmware image;
- uses a fixed flash address of `0x0`;
- detects and rejects chips other than ESP32-S3;
- flashes through Web Serial in Chrome or Edge;
- never accesses or writes eFuses;
- does not enable Secure Boot.

The deployment workflow mirrors the firmware image into the GitHub Pages site, so the browser downloads it from the same origin and does not require CORS on the source server. The source endpoint is intentionally not displayed in the web interface.

The firmware server must allow cross-origin downloads with CORS, for example `Access-Control-Allow-Origin: *`.

## Development

```bash
npm install
npm run dev
```

Web Serial requires a secure origin: HTTPS or `localhost`.

## Build

```bash
npm run build
```

The GitHub Actions workflow automatically publishes `dist` to GitHub Pages on every push to `main`.

## Limitations

The firmware must be a complete flash image compatible with writing at `0x0`. `esptool-js` does not program eFuses and does not replace `espefuse` or `espsecure`.
