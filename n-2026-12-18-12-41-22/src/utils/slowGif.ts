export interface DecodedGifFrame {
  canvas: HTMLCanvasElement;
  delayMs: number;
}

export interface DecodedGifData {
  width: number;
  height: number;
  frames: DecodedGifFrame[];
}

const gifCache = new Map<string, Promise<DecodedGifData | null>>();

function decompressLzw(minCodeSize: number, data: Uint8Array, pixelCount: number): Uint8Array {
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  let codeMask = (1 << codeSize) - 1;

  // Use flat prefix/suffix tables up to 4096 entries for fast, allocation-free LZW decoding
  const prefix = new Int16Array(4096);
  const suffix = new Uint8Array(4096);
  const stack = new Uint8Array(4096);

  const resetTable = () => {
    codeSize = minCodeSize + 1;
    nextCode = eoiCode + 1;
    codeMask = (1 << codeSize) - 1;
    for (let i = 0; i < clearCode; i++) {
      prefix[i] = -1;
      suffix[i] = i;
    }
  };

  resetTable();

  const output = new Uint8Array(pixelCount);
  let outPos = 0;
  let bitBuffer = 0;
  let bitCount = 0;
  let bytePos = 0;
  let prevCode = -1;
  let firstChar = 0;

  const readCode = (): number => {
    while (bitCount < codeSize && bytePos < data.length) {
      bitBuffer |= data[bytePos++] << bitCount;
      bitCount += 8;
    }
    if (bitCount < codeSize) return eoiCode;
    const code = bitBuffer & codeMask;
    bitBuffer >>>= codeSize;
    bitCount -= codeSize;
    return code;
  };

  while (outPos < pixelCount) {
    const code = readCode();
    if (code === eoiCode) break;
    if (code === clearCode) {
      resetTable();
      prevCode = -1;
      continue;
    }

    let inCode = code;
    let stackTop = 0;

    if (prevCode === -1) {
      if (code < clearCode && outPos < pixelCount) {
        output[outPos++] = suffix[code];
      }
      firstChar = suffix[code] ?? 0;
      prevCode = code;
      continue;
    }

    if (code === nextCode) {
      stack[stackTop++] = firstChar;
      inCode = prevCode;
    } else if (code > nextCode) {
      break;
    }

    while (inCode >= clearCode && stackTop < 4095) {
      stack[stackTop++] = suffix[inCode];
      inCode = prefix[inCode];
      if (inCode < 0) break;
    }

    firstChar = suffix[inCode >= 0 ? inCode : 0];
    stack[stackTop++] = firstChar;

    for (let i = stackTop - 1; i >= 0 && outPos < pixelCount; i--) {
      output[outPos++] = stack[i];
    }

    if (nextCode < 4096) {
      prefix[nextCode] = prevCode;
      suffix[nextCode] = firstChar;
      nextCode++;
      if (nextCode === 1 << codeSize && codeSize < 12) {
        codeSize++;
        codeMask = (1 << codeSize) - 1;
      }
    }
    prevCode = code;
  }

  return output;
}

function parseGifBuffer(buffer: ArrayBuffer): DecodedGifData | null {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 14) return null;
  const sig = String.fromCharCode(bytes[0], bytes[1], bytes[2]);
  if (sig !== 'GIF') return null;

  const width = bytes[6] | (bytes[7] << 8);
  const height = bytes[8] | (bytes[9] << 8);
  if (width <= 0 || height <= 0) return null;

  const packed = bytes[10];
  const hasGct = (packed & 0x80) !== 0;
  const gctSize = hasGct ? 1 << ((packed & 0x07) + 1) : 0;
  let pos = 13;

  let gct: Uint8Array | null = null;
  if (hasGct) {
    gct = bytes.subarray(pos, pos + gctSize * 3);
    pos += gctSize * 3;
  }

  const readSubBlocks = (): Uint8Array => {
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (pos < bytes.length) {
      const len = bytes[pos++];
      if (len === 0) break;
      const chunk = bytes.subarray(pos, Math.min(bytes.length, pos + len));
      chunks.push(chunk);
      total += chunk.length;
      pos += len;
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const ch of chunks) {
      merged.set(ch, offset);
      offset += ch.length;
    }
    return merged;
  };

  const compCanvas = document.createElement('canvas');
  compCanvas.width = width;
  compCanvas.height = height;
  const compCtx = compCanvas.getContext('2d', { willReadFrequently: true });
  if (!compCtx) return null;

  const frames: DecodedGifFrame[] = [];
  let delayCs = 10;
  let disposal = 0;
  let transparentIndex = -1;

  while (pos < bytes.length) {
    const blockId = bytes[pos++];
    if (blockId === 0x3b) break; // Trailer

    if (blockId === 0x21) {
      // Extension block
      const label = bytes[pos++];
      if (label === 0xf9 && pos + 5 < bytes.length) {
        const blockSize = bytes[pos++];
        if (blockSize === 4) {
          const gcePacked = bytes[pos];
          disposal = (gcePacked >> 2) & 0x07;
          const hasTransparency = (gcePacked & 0x01) !== 0;
          delayCs = bytes[pos + 1] | (bytes[pos + 2] << 8);
          transparentIndex = hasTransparency ? bytes[pos + 3] : -1;
        }
        pos += blockSize;
        if (bytes[pos] === 0) pos++;
      } else {
        readSubBlocks();
      }
      continue;
    }

    if (blockId === 0x2c) {
      if (pos + 9 >= bytes.length) break;
      const fx = bytes[pos] | (bytes[pos + 1] << 8);
      const fy = bytes[pos + 2] | (bytes[pos + 3] << 8);
      const fw = bytes[pos + 4] | (bytes[pos + 5] << 8);
      const fh = bytes[pos + 6] | (bytes[pos + 7] << 8);
      const fPacked = bytes[pos + 8];
      pos += 9;

      const hasLct = (fPacked & 0x80) !== 0;
      const interlaced = (fPacked & 0x40) !== 0;
      const lctSize = hasLct ? 1 << ((fPacked & 0x07) + 1) : 0;
      let ct = gct;
      if (hasLct) {
        ct = bytes.subarray(pos, pos + lctSize * 3);
        pos += lctSize * 3;
      }

      const minCodeSize = bytes[pos++];
      const lzwBytes = readSubBlocks();
      if (!ct || fw <= 0 || fh <= 0) {
        delayCs = 10;
        disposal = 0;
        transparentIndex = -1;
        continue;
      }

      const indices = decompressLzw(minCodeSize, lzwBytes, fw * fh);
      const restorePrev = disposal === 3 ? compCtx.getImageData(0, 0, width, height) : null;

      const patchCanvas = document.createElement('canvas');
      patchCanvas.width = fw;
      patchCanvas.height = fh;
      const patchCtx = patchCanvas.getContext('2d');
      if (patchCtx) {
        const imgData = patchCtx.createImageData(fw, fh);
        const rgba = imgData.data;

        const interlacePasses = [
          { start: 0, step: 8 },
          { start: 4, step: 8 },
          { start: 2, step: 4 },
          { start: 1, step: 2 },
        ];

        const mapRow = (rowIdx: number): number => {
          if (!interlaced) return rowIdx;
          let count = 0;
          for (const pass of interlacePasses) {
            const rowsInPass = Math.ceil((fh - pass.start) / pass.step);
            if (rowIdx < count + rowsInPass) {
              return pass.start + (rowIdx - count) * pass.step;
            }
            count += rowsInPass;
          }
          return rowIdx;
        };

        for (let r = 0; r < fh; r++) {
          const destRow = mapRow(r);
          for (let col = 0; col < fw; col++) {
            const cIdx = indices[r * fw + col];
            if (cIdx === transparentIndex) continue;
            const palOffset = cIdx * 3;
            if (palOffset + 2 >= ct.length) continue;
            const pxOffset = (destRow * fw + col) * 4;
            rgba[pxOffset] = ct[palOffset];
            rgba[pxOffset + 1] = ct[palOffset + 1];
            rgba[pxOffset + 2] = ct[palOffset + 2];
            rgba[pxOffset + 3] = 255;
          }
        }
        patchCtx.putImageData(imgData, 0, 0);
        compCtx.drawImage(patchCanvas, fx, fy);
      }

      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = width;
      frameCanvas.height = height;
      const frameCtx = frameCanvas.getContext('2d');
      if (frameCtx) {
        frameCtx.imageSmoothingEnabled = false;
        frameCtx.drawImage(compCanvas, 0, 0);
      }

      const rawDelayMs = delayCs <= 1 ? 100 : delayCs * 10;
      frames.push({ canvas: frameCanvas, delayMs: rawDelayMs });

      if (disposal === 2) {
        compCtx.clearRect(fx, fy, fw, fh);
      } else if (disposal === 3 && restorePrev) {
        compCtx.putImageData(restorePrev, 0, 0);
      }

      delayCs = 10;
      disposal = 0;
      transparentIndex = -1;
    } else {
      break;
    }
  }

  return frames.length > 0 ? { width, height, frames } : null;
}

export function loadDecodedGif(url: string): Promise<DecodedGifData | null> {
  const existing = gifCache.get(url);
  if (existing) return existing;

  const task = fetch(url, { mode: 'cors' })
    .then((res) => {
      if (!res.ok) return null;
      return res.arrayBuffer();
    })
    .then((buf) => (buf ? parseGifBuffer(buf) : null))
    .catch(() => null);

  gifCache.set(url, task);
  return task;
}
