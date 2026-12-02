'use client';

import { useEffect, useRef } from 'react';
import type { LegacyScript } from '@/lib/legacy';
import { runScripts } from '@/lib/shell';

type Props = { html: string; scripts: LegacyScript[]; bodyAttrs: Record<string, string> };

/**
 * Страница старого сайта: разметка рисуется React, а исходные скрипты
 * (layout.js, i18n.js, pages/*.js …) выполняются в прежнем порядке — поведение 1:1.
 * Переходы между страницами — обычные ссылки (полная загрузка), как на старом сайте.
 */
export default function LegacyPage({ html, scripts, bodyAttrs }: Props) {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // защита от двойного запуска в dev (StrictMode)
    started.current = true;
    for (const [k, v] of Object.entries(bodyAttrs)) document.body.setAttribute(k, v);
    runScripts(scripts);
  }, [scripts, bodyAttrs]);

  return <div style={{ display: 'contents' }} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}
