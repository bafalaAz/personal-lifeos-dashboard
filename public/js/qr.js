/** Pure Zero-Dependency ISO/IEC 18004 QR Code SVG Generator (Versions 1–5, EC Level L, Byte Mode) */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEC(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j++) rem[j] = rem[j + 1];
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

// Single-block EC Level L specifications (ISO/IEC 18004)
const SPECS = [
  { ver: 1, size: 21, dataCw: 19, ecCw: 7, align: null },
  { ver: 2, size: 25, dataCw: 34, ecCw: 10, align: 18 },
  { ver: 3, size: 29, dataCw: 55, ecCw: 15, align: 22 },
  { ver: 4, size: 33, dataCw: 80, ecCw: 20, align: 26 },
  { ver: 5, size: 37, dataCw: 108, ecCw: 26, align: 30 },
];

// Official ISO/IEC 18004 format strings for EC Level L (01) and Mask 0..7
const FORMAT_BITS_L = [
  0x77c4, // mask 0
  0x72f3, // mask 1
  0x7daa, // mask 2
  0x789d, // mask 3
  0x662f, // mask 4
  0x6318, // mask 5
  0x6c41, // mask 6
  0x6976, // mask 7
];

function encodeCodewords(text) {
  const bytes = new TextEncoder().encode(text);
  const spec = SPECS.find((s) => bytes.length + 2 <= s.dataCw);
  if (!spec) return null;

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Byte mode indicator (0100) + 8-bit char count
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const totalBits = spec.dataCw * 8;
  // Terminator up to 4 zero bits
  const term = Math.min(4, totalBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const data = new Uint8Array(spec.dataCw);
  for (let i = 0; i < bits.length / 8; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
    data[i] = v;
  }
  const pads = [0xec, 0x11];
  let p = 0;
  for (let i = bits.length / 8; i < spec.dataCw; i++) {
    data[i] = pads[p++ & 1];
  }

  const ec = rsComputeEC(data, spec.ecCw);
  const all = new Uint8Array(spec.dataCw + spec.ecCw);
  all.set(data, 0);
  all.set(ec, spec.dataCw);
  return { spec, codewords: all };
}

function buildMatrix(spec, codewords, maskId = 0) {
  const n = spec.size;
  const mod = Array.from({ length: n }, () => new Uint8Array(n));
  const isFn = Array.from({ length: n }, () => new Uint8Array(n));

  const setFn = (r, c, dark) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    mod[r][c] = dark ? 1 : 0;
    isFn[r][c] = 1;
  };

  // Finder patterns + 1-module white separators
  const drawFinder = (tr, tc) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = tr + dr;
        const c = tc + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const inside = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inside &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFn(r, c, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  // Alignment pattern (Versions 2–5)
  if (spec.align !== null) {
    const ar = spec.align;
    const ac = spec.align;
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        setFn(ar + dr, ac + dc, dist !== 1);
      }
    }
  }

  // Dark module + reserve format areas
  setFn(4 * spec.ver + 9, 8, true);
  for (let i = 0; i <= 8; i++) {
    if (!isFn[8][i]) setFn(8, i, false);
    if (!isFn[i][8]) setFn(i, 8, false);
  }
  for (let i = n - 8; i < n; i++) {
    if (!isFn[8][i]) setFn(8, i, false);
    if (!isFn[i][8]) setFn(i, 8, false);
  }

  // Place data + EC bits in zigzag upward/downward 2-column strips
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (isFn[r][c]) continue;
        let bit = 0;
        if (bitIdx < totalBits) {
          bit = (codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        // Apply mask
        let flip = false;
        if (maskId === 0) flip = (r + c) % 2 === 0;
        else if (maskId === 1) flip = r % 2 === 0;
        else if (maskId === 2) flip = c % 3 === 0;
        else if (maskId === 3) flip = (r + c) % 3 === 0;
        else if (maskId === 4) flip = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        else if (maskId === 5) flip = ((r * c) % 2) + ((r * c) % 3) === 0;
        else if (maskId === 6) flip = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        else flip = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        mod[r][c] = bit ^ (flip ? 1 : 0);
      }
    }
    upward = !upward;
  }

  // Write 15-bit format info around finders
  const fmt = FORMAT_BITS_L[maskId];
  const fbit = (i) => (fmt >> i) & 1; // bit 0 is LSB, bit 14 is MSB
  // Copy 1 (top-left)
  for (let i = 0; i <= 5; i++) mod[8][i] = fbit(14 - i);
  mod[8][7] = fbit(8);
  mod[8][8] = fbit(7);
  mod[7][8] = fbit(6);
  for (let i = 9; i <= 14; i++) mod[14 - i][8] = fbit(14 - i);
  // Copy 2 (bottom-left + top-right)
  for (let i = 0; i < 8; i++) mod[8][n - 1 - i] = fbit(i);
  for (let i = 0; i < 7; i++) mod[n - 1 - i][8] = fbit(14 - i);
  mod[4 * spec.ver + 9][8] = 1;

  return mod;
}

export function renderQRCodeSVG(text, sizePx = 152) {
  const encoded = encodeCodewords(String(text || ""));
  if (!encoded) {
    return `<div style="width:${sizePx}px;height:${sizePx}px;display:grid;place-items:center;border-radius:16px;background:#fff;color:var(--muted);font-size:11px;text-align:center;padding:12px">URL too long for compact QR</div>`;
  }
  const matrix = buildMatrix(encoded.spec, encoded.codewords, 0);
  const n = encoded.spec.size;
  const quiet = 3;
  const vb = n + quiet * 2;
  let path = "";
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        path += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
  }
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${vb} ${vb}" shape-rendering="crispEdges" role="img" aria-label="QR Code for ${String(text).replace(/"/g, "")}" style="display:block;border-radius:16px;background:#ffffff;box-shadow:0 8px 22px -12px rgba(20,16,10,0.35)">
      <rect width="${vb}" height="${vb}" fill="#ffffff"/>
      <path d="${path}" fill="#1a1917"/>
    </svg>
  `;
}
