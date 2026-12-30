import type { Config } from '../../platform/config.js';

export async function sendTelegram(config: Config, payload: Record<string, unknown>): Promise<void> {
  const text = [
    'Новая заявка с сайта',
    `Имя: ${String(payload.name ?? '')}`,
    `Телефон: ${String(payload.phone ?? '')}`,
    payload.email ? `Email: ${String(payload.email)}` : null,
    `Источник: ${String(payload.source ?? '')}`,
    payload.message ? `Сообщение: ${String(payload.message)}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await fetch(`https://api.telegram.org/bot${config.telegram.botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: config.telegram.chatId, text }),
  });
  if (!response.ok) throw new Error(`telegram ${response.status}`);
}
