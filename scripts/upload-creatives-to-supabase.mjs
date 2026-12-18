#!/usr/bin/env node
/* global process, console, fetch */
/**
 * One-time uploader for offloading public/creatives/* (~49 MB) to Supabase Storage public bucket `creatives`.
 * Usage:
 *   VITE_SUPABASE_URL=https://xdldpicqbirzbtzsvgec.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=<uat-service-role-key> \
 *   node scripts/upload-creatives-to-supabase.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
if (!supabaseUrl || !serviceKey) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const dir = path.resolve(process.cwd(), 'public/creatives');
const files = (await fs.readdir(dir)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
console.log(`Uploading ${files.length} files to ${supabaseUrl}/storage/v1/object/creatives/...`);

let uploaded = 0;
for (const file of files) {
  const buf = await fs.readFile(path.join(dir, file));
  const contentType = file.endsWith('.png')
    ? 'image/png'
    : file.endsWith('.webp')
      ? 'image/webp'
      : 'image/jpeg';
  const resp = await fetch(`${supabaseUrl}/storage/v1/object/creatives/${encodeURIComponent(file)}`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': contentType,
      'x-upsert': 'true',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
    body: buf,
  });
  if (!resp.ok) {
    console.error(`Failed ${file}: HTTP ${resp.status} ${await resp.text()}`);
    process.exit(1);
  }
  uploaded += 1;
}

console.log(`Uploaded ${uploaded}/${files.length} files.`);
console.log(`Set VITE_CREATIVES_CDN_URL=${supabaseUrl}/storage/v1/object/public/creatives`);
