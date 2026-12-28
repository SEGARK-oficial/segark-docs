/**
 * Resposta do leitor a "podemos medir sua visita?" (Microsoft Clarity). Mesma regra do www.segark.com:
 * nada é carregado antes de "Aceitar". Fica no localStorage deste domínio (o do www é outro), nunca em cookie.
 * `null` = ainda não respondeu. Mudou o que se mede? Troque o sufixo da chave para perguntar de novo.
 */
export type Consent = 'granted' | 'denied';

const KEY = 'segark.consent.analytics.v1';
const listeners = new Set<() => void>();
let reopened = false;
/** Vale para esta página quando o navegador bloqueia o localStorage. */
let answer: Consent | null = null;

declare global {
  interface Window {
    clarity?: ((...args: unknown[]) => void) & {q?: unknown[]};
  }
}

export function subscribe(callback: () => void) {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function readConsent(): Consent | null {
  try {
    const value = window.localStorage.getItem(KEY);
    if (value === 'granted' || value === 'denied') return value;
  } catch {
    // Armazenamento bloqueado: usa a resposta em memória.
  }
  return answer;
}

export function readOpen(): boolean {
  return reopened || readConsent() === null;
}

export function writeConsent(value: Consent) {
  const before = readConsent();
  answer = value;
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    // Ver readConsent.
  }
  reopened = false;
  listeners.forEach((callback) => callback());
  // Revogou depois de o Clarity rodar: manda apagar os cookies e recarrega, para o script sair da página.
  if (before === 'granted' && value === 'denied') {
    window.clarity?.('consentv2', {ad_Storage: 'denied', analytics_Storage: 'denied'});
    window.clarity?.('consent', false);
    window.location.reload();
  }
}

export function reopen() {
  reopened = true;
  listeners.forEach((callback) => callback());
}
