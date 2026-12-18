import { existsSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FRONTEND = path.join(ROOT, 'frontend');
export const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
export const UPLOADS = path.join(DATA, 'uploads');
mkdirSync(UPLOADS, { recursive: true });

export const production = process.env.NODE_ENV === 'production';
// على الاستضافة الباسورد لازم ييجي من إعداداتها، مش من ملف ممكن يتمسح
if (production && (process.env.ADMIN_PASSWORD || '').length < 12) {
  console.error('NODE_ENV=production needs ADMIN_PASSWORD (12+ characters) in the host settings.');
  process.exit(1);
}

// أول تشغيل: اعمل .env وولّد باسورد للأدمن. الاختبارات بتبعت القيم من البيئة مباشرة.
const envFile = path.join(ROOT, '.env');
if (!process.env.ADMIN_PASSWORD) {
  if (!existsSync(envFile)) copyFileSync(path.join(ROOT, '.env.example'), envFile);
  const text = readFileSync(envFile, 'utf8');
  if (/^ADMIN_PASSWORD=[ \t]*\r?$/m.test(text)) {
    const password = randomBytes(9).toString('base64url');
    writeFileSync(envFile, text.replace(/^ADMIN_PASSWORD=[ \t]*\r?$/m, `ADMIN_PASSWORD=${password}`));
  }
  process.loadEnvFile(envFile);
}

export const config = {
  port: Number(process.env.PORT) || 3000,
  adminUser: process.env.ADMIN_USER || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD,
  ai: {
    baseUrl: (process.env.AI_BASE_URL || '').replace(/\/+$/, ''),
    model: process.env.AI_MODEL || '',
    key: process.env.AI_API_KEY || '',
  },
};
export const company = JSON.parse(readFileSync(path.join(ROOT, 'backend', 'company.json'), 'utf8'));
