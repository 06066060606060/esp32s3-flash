import { ESPLoader, Transport } from 'esptool-js';
import './style.css';

const FIRMWARE_URL = 'https://tesla.xbmod.fr/firmware.bin';
const FLASH_ADDRESS = 0x0;

const flashButton = document.querySelector('#flash-button');
const firmwareUrl = document.querySelector('#firmware-url');
const status = document.querySelector('#status');
const progressBar = document.querySelector('#progress-bar');
const log = document.querySelector('#log');

firmwareUrl.textContent = FIRMWARE_URL;

function writeLog(message) {
  log.textContent += `${message}\n`;
  log.scrollTop = log.scrollHeight;
}

function setStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle('error', isError);
  writeLog(message);
}

function setProgress(value) {
  progressBar.style.width = `${Math.max(0, Math.min(100, value))}%`;
}

async function downloadFirmware() {
  setStatus('Téléchargement du firmware…');
  const response = await fetch(FIRMWARE_URL, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Téléchargement impossible : HTTP ${response.status} ${response.statusText}`);
  }
  const data = new Uint8Array(await response.arrayBuffer());
  if (data.length < 4) {
    throw new Error('Le fichier firmware est vide ou invalide.');
  }
  writeLog(`Firmware téléchargé : ${data.length} octets.`);
  return data;
}

async function flashFirmware() {
  if (!('serial' in navigator)) {
    throw new Error('Web Serial n’est pas disponible. Utilise Chrome ou Edge en HTTPS.');
  }

  const firmware = await downloadFirmware();
  setStatus('Sélectionne le port USB de l’ESP32-S3…');
  const port = await navigator.serial.requestPort();
  const transport = new Transport(port, true);
  const loader = new ESPLoader({
    transport,
    baudrate: 115200,
    terminal: {
      clean: () => {},
      writeLine: (line) => writeLog(line),
      write: (text) => writeLog(text),
    },
  });

  try {
    setStatus('Connexion à la carte…');
    const chipName = await loader.main();
    writeLog(`Chip détecté : ${chipName}`);
    if (!String(chipName).toUpperCase().includes('ESP32-S3')) {
      throw new Error(`Cette page accepte uniquement ESP32-S3. Chip détecté : ${chipName}`);
    }

    setStatus('Écriture du firmware à l’adresse 0x0…');
    await loader.writeFlash({
      fileArray: [{ data: firmware, address: FLASH_ADDRESS }],
      eraseAll: false,
      compress: true,
      reportProgress: (_fileIndex, written, total) => {
        const percent = total ? (written / total) * 100 : 0;
        setProgress(percent);
        status.textContent = `Écriture du firmware… ${percent.toFixed(0)} %`;
      },
    });
    await loader.after('hard_reset');
    setProgress(100);
    setStatus('Firmware ESP32-S3 flashé avec succès.');
  } finally {
    await transport.disconnect().catch(() => {});
  }
}

flashButton.addEventListener('click', async () => {
  flashButton.disabled = true;
  setProgress(0);
  try {
    await flashFirmware();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setStatus(message, true);
  } finally {
    flashButton.disabled = false;
  }
});
