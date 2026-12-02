import { legacyPage } from '@/lib/legacy';
import LegacyPage from '@/components/LegacyPage';

const page = legacyPage("interaktiv");

export const metadata = { title: page.title, description: page.description || undefined };

export default function Page() {
  return <LegacyPage html={page.html} scripts={page.scripts} bodyAttrs={page.bodyAttrs} />;
}
