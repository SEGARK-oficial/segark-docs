import {useEffect, useSyncExternalStore} from 'react';
import Translate, {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';

import {readConsent, readOpen, reopen, subscribe, writeConsent} from './consent';
import styles from './styles.module.css';

/** Id do projeto no Clarity (público). Vazio em dev e em pull request: sem ele não há Clarity nem aviso. */
function useClarityId(): string {
  const {siteConfig} = useDocusaurusContext();
  return String(siteConfig.customFields?.clarityId ?? '');
}

function loadClarity(id: string) {
  if (window.clarity) return;
  const queue: NonNullable<Window['clarity']> = (...args: unknown[]) => {
    (queue.q = queue.q ?? []).push(args);
  };
  window.clarity = queue;
  queue('consentv2', {ad_Storage: 'denied', analytics_Storage: 'granted'});
  // Mesmo projeto do www: esta etiqueta separa a doc nos filtros do painel.
  queue('set', 'site', 'docs');
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** Aviso de cookies e, só depois do aceite, o Clarity. O servidor nunca o renderiza (não sabe a resposta). */
export default function Analytics() {
  const id = useClarityId();
  const {i18n} = useDocusaurusContext();
  const consent = useSyncExternalStore(subscribe, readConsent, () => null);
  const open = useSyncExternalStore(subscribe, readOpen, () => false);

  useEffect(() => {
    if (id && consent === 'granted') loadClarity(id);
  }, [id, consent]);

  if (!id || !open) return null;
  const policy = `https://www.segark.com/${i18n.currentLocale.toLowerCase()}/privacy#cookies`;
  return (
    <section
      className={styles.banner}
      aria-label={translate({id: 'consent.label', message: 'Consentimento de cookies'})}>
      <p>
        <Translate id="consent.text">
          Podemos usar o Microsoft Clarity para entender como a documentação é usada (cliques, rolagem e gravações da visita com o texto digitado mascarado)? Nada é carregado sem o seu aceite, e você pode mudar de ideia quando quiser, no rodapé.
        </Translate>{' '}
        <a href={policy}>
          <Translate id="consent.policy">Política de privacidade</Translate>
        </a>
      </p>
      <div className={styles.actions}>
        {/* Mesmo peso visual: recusar é tão fácil quanto aceitar. */}
        <button type="button" className="button button--primary button--sm" onClick={() => writeConsent('granted')}>
          <Translate id="consent.accept">Aceitar</Translate>
        </button>
        <button type="button" className="button button--primary button--sm" onClick={() => writeConsent('denied')}>
          <Translate id="consent.decline">Recusar</Translate>
        </button>
      </div>
    </section>
  );
}

/** Botão do rodapé que traz o aviso de volta. */
export function ConsentSettings() {
  if (!useClarityId()) return null;
  return (
    <div className={styles.settings}>
      <button type="button" onClick={reopen}>
        <Translate id="consent.settings">Preferências de cookies</Translate>
      </button>
    </div>
  );
}
