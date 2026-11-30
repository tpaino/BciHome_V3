#!/usr/bin/env node
/**
 * Script de validación automatizada del catálogo de fotografías de HomeMarket.
 * Verifica:
 * 1. Ninguna imagen ni fallback de HomeMarket usa SVG o `data:image/svg+xml`.
 * 2. Cada propiedad tiene entre 3 y 4 imágenes (`images.length >= 3 && <= 4`),
 *    con la primera etiquetada como exterior.
 * 3. El 100% de las URLs/archivos y sus contenidos binarios (SHA-256) son únicos.
 * 4. Cada archivo existe físicamente en `public/stock-properties/`, es una fotografía
 *    real válida (WebP o JPEG, nunca HTML ni SVG) y tiene orientación vertical (`height > width`).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const STOCK_DIR = path.join(ROOT, 'public', 'stock-properties');
const CATALOG_FILE = path.join(ROOT, 'src', 'data', 'catalog', 'verticalCatalog.ts');
const CHECK_NO_SVG_FILES = [
  path.join(ROOT, 'src', 'data', 'mockProperties.ts'),
  path.join(ROOT, 'src', 'data', 'catalog', 'verticalCatalog.ts'),
  path.join(ROOT, 'src', 'data', 'catalog', 'catalogHelpers.ts'),
  path.join(ROOT, 'src', 'components', 'homemarket', 'PropertyImageGallery.tsx'),
  path.join(ROOT, 'src', 'components', 'homemarket', 'HomeMarketTab.tsx'),
];

function parseWebpDimensions(buf) {
  if (buf.length < 30) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    return null;
  }
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') {
    const width = buf.readUInt16LE(26) & 0x3fff;
    const height = buf.readUInt16LE(28) & 0x3fff;
    return { format: 'WEBP (VP8)', width, height };
  }
  if (chunk === 'VP8L') {
    const b0 = buf[21];
    const b1 = buf[22];
    const b2 = buf[23];
    const b3 = buf[24];
    const width = 1 + (((b1 & 0x3f) << 8) | b0);
    const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    return { format: 'WEBP (VP8L)', width, height };
  }
  if (chunk === 'VP8X') {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { format: 'WEBP (VP8X)', width, height };
  }
  return null;
}

function parseJpegDimensions(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      const height = buf.readUInt16BE(offset + 5);
      const width = buf.readUInt16BE(offset + 7);
      return { format: 'JPEG', width, height };
    }
    const size = buf.readUInt16BE(offset + 2);
    if (size < 2) break;
    offset += 2 + size;
  }
  return null;
}

function inspectImageFile(filePath) {
  const buf = fs.readFileSync(filePath);
  const headText = buf.subarray(0, 256).toString('utf8').toLowerCase();
  if (headText.includes('<svg') || headText.includes('<!doctype html') || headText.includes('<html')) {
    throw new Error(`El archivo no es una fotografía real (contiene HTML/SVG): ${filePath}`);
  }
  const meta = parseWebpDimensions(buf) || parseJpegDimensions(buf);
  if (!meta) {
    throw new Error(`Formato de imagen inválido o no soportado (se requiere WebP/JPEG): ${filePath}`);
  }
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  return { ...meta, bytes: buf.length, sha256 };
}

const errors = [];

// 1. Verificar ausencia total de SVG en archivos de HomeMarket / catálogo
for (const filePath of CHECK_NO_SVG_FILES) {
  const src = fs.readFileSync(filePath, 'utf8');
  if (/data:image\/svg\+xml/i.test(src) || /<svg\b/i.test(src) || /\.svg['"`]/i.test(src)) {
    errors.push(`Referencia SVG prohibida detectada en ${path.relative(ROOT, filePath)}`);
  }
}

// 2. Parsear el mapa de propiedades desde verticalCatalog.ts
const catalogSrc = fs.readFileSync(CATALOG_FILE, 'utf8');
const propRegex = /'([a-z0-9-]+)':\s*\[([\s\S]*?)\],/g;
const imgRegex = /stockPropertyAssetUrl\('([^']+)'\)\s*,\s*label:\s*'([^']+)'/g;

const properties = [];
let propMatch;
while ((propMatch = propRegex.exec(catalogSrc)) !== null) {
  const id = propMatch[1];
  const block = propMatch[2];
  const images = [];
  let imgMatch;
  while ((imgMatch = imgRegex.exec(block)) !== null) {
    images.push({ fileName: imgMatch[1], label: imgMatch[2] });
  }
  properties.push({ id, images });
}

if (properties.length === 0) {
  errors.push('No se encontraron propiedades en verticalCatalog.ts');
}

const seenFiles = new Set();
const seenHashes = new Set();
let totalPhotos = 0;

for (const prop of properties) {
  if (prop.images.length < 3 || prop.images.length > 4) {
    errors.push(
      `Propiedad ${prop.id} tiene ${prop.images.length} imágenes (se requieren entre 3 y 4)`
    );
  }
  if (!prop.images[0] || !/exterior|fachada/i.test(prop.images[0].label)) {
    errors.push(
      `Propiedad ${prop.id} no tiene portada etiquetada como exterior ("${prop.images[0]?.label}")`
    );
  }

  for (const img of prop.images) {
    totalPhotos += 1;
    if (!/\.(webp|jpe?g)$/i.test(img.fileName)) {
      errors.push(`Extensión inválida en ${prop.id}: ${img.fileName}`);
    }
    if (seenFiles.has(img.fileName)) {
      errors.push(`Archivo repetido entre propiedades: ${img.fileName} (${prop.id})`);
    }
    seenFiles.add(img.fileName);

    const fullPath = path.join(STOCK_DIR, img.fileName);
    if (!fs.existsSync(fullPath)) {
      errors.push(`Archivo faltante en disco: public/stock-properties/${img.fileName}`);
      continue;
    }

    try {
      const info = inspectImageFile(fullPath);
      if (info.height <= info.width) {
        errors.push(
          `Imagen NO vertical (${info.width}x${info.height}): ${img.fileName}`
        );
      }
      if (seenHashes.has(info.sha256)) {
        errors.push(`Contenido binario duplicado (SHA-256) en ${img.fileName}`);
      }
      seenHashes.add(info.sha256);
    } catch (err) {
      errors.push(String(err.message || err));
    }
  }
}

// 3. Verificar que no haya archivos huérfanos en public/stock-properties/
if (fs.existsSync(STOCK_DIR)) {
  const diskFiles = fs.readdirSync(STOCK_DIR).filter((f) => !f.startsWith('.'));
  for (const df of diskFiles) {
    if (!seenFiles.has(df)) {
      errors.push(`Archivo no referenciado en public/stock-properties/: ${df}`);
    }
  }
} else {
  errors.push('No existe el directorio public/stock-properties/');
}

if (errors.length > 0) {
  console.error('❌ Validación fallida:\n- ' + errors.join('\n- '));
  process.exit(1);
}

console.log(
  `✅ Validación exitosa: ${properties.length} propiedades, ${totalPhotos} fotografías reales verticales 100% únicas (0 SVGs, 0 duplicados, todas verificadas con height > width).`
);
