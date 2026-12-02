import fs from 'node:fs';
import path from 'node:path';

export type LegacyScript = { src?: string; code?: string };
export type LegacyPageData = {
  title: string;
  description: string;
  bodyAttrs: Record<string, string>;
  scripts: LegacyScript[];
  html: string;
};

export function legacyPage(name: string): LegacyPageData {
  const file = path.join(process.cwd(), 'content/pages', name + '.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
