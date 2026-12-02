/** Типы глобального объекта window.Portal из старого layout.js (только то, что нужно React-страницам). */
export type PortalUser = { v: 2; id: string; login: string; fullname: string; role: 'teacher' | 'student'; group: string; specialty: string };
export type Student = { id: string; name: string; group?: string; login?: string };
export type LoginResult = { ok: true; user: PortalUser } | { ok: false; error: string };

export interface PortalApi {
  Auth: {
    user(): PortalUser | null;
    students(): Student[];
  };
  store: { get<T>(key: string, fallback: T): T; set(key: string, value: unknown): boolean; del(key: string): void };
  toast(msg: string, icon?: string): void;
  reveal(root?: Element): void;
}

export const getPortal = (): PortalApi => (window as unknown as { Portal: PortalApi }).Portal;
