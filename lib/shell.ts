'use client';

import { useEffect, useRef, useState } from 'react';
import type { LegacyScript } from '@/lib/legacy';

/** Общая оболочка старого сайта (шапка, подвал, i18n, данные, авторизация). */
export const SHELL_SCRIPTS: LegacyScript[] = [
  { src: '/assets/js/data/modules-raw.js' },
  { src: '/assets/js/data/modules.js' },
  { src: '/assets/js/data/ai-tools.js' },
  { src: '/assets/js/data/groups.js' },
  { src: '/assets/js/data/accounts.js' },
  { src: '/portal-db/hydrate.js' }, // студенты и группы из базы данных
  { src: '/assets/js/data/custom-data.js' },
  { src: '/assets/js/data/sync-config.js' },
  { src: '/assets/js/sync.js' },
  { src: '/assets/js/i18n.js' },
  { src: '/assets/js/layout.js' },
  { src: '/portal-db/hook.js' },
  { src: '/portal-db/arrays.js' },
];

export function runScript(s: LegacyScript): Promise<void> {
  return new Promise(resolve => {
    const el = document.createElement('script');
    if (s.src) {
      el.src = s.src;
      el.async = false;
      el.onload = () => resolve();
      el.onerror = () => resolve(); // как в браузере: ошибка одного файла не останавливает остальные
    } else {
      el.textContent = s.code || '';
    }
    document.body.appendChild(el);
    if (!s.src) resolve();
  });
}

export async function runScripts(list: LegacyScript[]) {
  // Подряд идущие внешние скрипты скачиваются параллельно (async=false сохраняет порядок выполнения),
  // inline-скрипт ждёт, пока выполнится всё, что стоит перед ним — порядок прежний, но без очереди из запросов.
  let batch: LegacyScript[] = [];
  const flush = async () => { const b = batch; batch = []; await Promise.all(b.map(runScript)); };
  for (const s of list) {
    if (s.src) batch.push(s);
    else { await flush(); await runScript(s); }
  }
  await flush();
  // старые скрипты слушают window 'load'; в React он мог уже сработать
  if (document.readyState === 'complete') window.dispatchEvent(new Event('load'));
}

/**
 * Подключает оболочку старого сайта к уже отрисованной React-странице.
 * Возвращает true, когда window.Portal готов.
 */
export function useShell(bodyAttrs: Record<string, string>) {
  const started = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    for (const [k, v] of Object.entries(bodyAttrs)) document.body.setAttribute(k, v);
    runScripts(SHELL_SCRIPTS).then(() => setReady(true));
  }, [bodyAttrs]);

  return ready;
}
