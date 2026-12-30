import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Локальная разработка: читает .env из корня репозитория и **переопределяет**
 * переменные окружения. Иначе глобально экспортированный DATABASE_URL молча
 * уводит сид и миграции в чужую базу (проверено на практике).
 * В production файл не читается.
 */
export function loadEnvFile(path = resolve(process.cwd(), '../../.env')): string | null {
  if (!existsSync(path)) return null;
  const contents = readFileSync(path, 'utf8');
  for (const rawLine of contents.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const index = line.indexOf('=');
    if (index < 1) continue;
    const key = line.slice(0, index).trim();
    let value = line.slice(index + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
  return path;
}
