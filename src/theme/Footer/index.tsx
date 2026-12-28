import type {ReactNode} from 'react';
import Footer from '@theme-original/Footer';

import Analytics, {ConsentSettings} from '@site/src/components/Analytics';

/** Rodapé do Docusaurus + "Preferências de cookies". O rodapé está em toda página, então o aviso mora aqui. */
export default function FooterWrapper(): ReactNode {
  return (
    <>
      <Footer />
      <ConsentSettings />
      <Analytics />
    </>
  );
}
