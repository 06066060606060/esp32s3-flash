import { ESPLoader, Transport } from 'esptool-js';
import './style.css';

// The deployment workflow mirrors the remote image into this site's origin.
// This avoids browser CORS restrictions while keeping the source endpoint out
// of the public page code.
const FIRMWARE_URL = `${import.meta.env.BASE_URL}firmware.bin`;
const FLASH_ADDRESS = 0x0;

const flashButton = document.querySelector('#flash-button');
const status = document.querySelector('#status');
const progressBar = document.querySelector('#progress-bar');
const log = document.querySelector('#log');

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

// esptool-js 0.5.x accepts firmware data as a binary string. Convert in
// chunks so large images do not exceed the JavaScript argument limit.
function bytesToBinaryString(bytes) {
  const chunkSize = 0x8000;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return binary;
}

async function downloadFirmware() {
  setStatus('Downloading firmware…');
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const separator = FIRMWARE_URL.includes('?') ? '&' : '?';
      const response = await fetch(`${FIRMWARE_URL}${separator}v=${Date.now()}`, {
        cache: 'no-store',
        mode: 'cors',
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      const data = new Uint8Array(await response.arrayBuffer());
      if (data.length < 4) {
        throw new Error('The firmware file is empty or invalid.');
      }
      writeLog(`Firmware downloaded: ${data.length} bytes.`);
      return data;
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        setStatus(`Firmware download retry ${attempt + 1}/3…`);
        await new Promise((resolve) => setTimeout(resolve, 700));
      }
    }
  }
  const reason = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(`Firmware download failed after 3 attempts (${reason}). Check CORS and network access.`);
}

async function flashFirmware() {
  if (!('serial' in navigator)) {
    throw new Error('Web Serial is unavailable. Use Chrome or Edge over HTTPS.');
  }

  const firmware = await downloadFirmware();
  const firmwareBinary = bytesToBinaryString(firmware);
  setStatus('Select the ESP32-S3 USB port…');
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
    setStatus('Connecting to the board…');
    const chipName = await loader.main();
    writeLog(`Chip détecté : ${chipName}`);
    if (!String(chipName).toUpperCase().includes('ESP32-S3')) {
      throw new Error(`This page only supports ESP32-S3. Detected chip: ${chipName}`);
    }

    setStatus('Writing firmware at address 0x0…');
    await loader.writeFlash({
      fileArray: [{ data: firmwareBinary, address: FLASH_ADDRESS }],
      // Keep the flash parameters stored in the image header and on the chip.
      // These fields are required by esptool-js even when no override is needed.
      flashMode: 'keep',
      flashFreq: 'keep',
      flashSize: 'keep',
      eraseAll: false,
      compress: true,
      reportProgress: (_fileIndex, written, total) => {
        const percent = total ? (written / total) * 100 : 0;
        setProgress(percent);
        status.textContent = `Writing firmware… ${percent.toFixed(0)} %`;
      },
    });
    await loader.after('hard_reset');
    setProgress(100);
    setStatus('ESP32-S3 firmware flashed successfully.');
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
