'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

declare global {
  interface Window {
    /** Instalado pelo script da moldura (lib/visitas-cliente.mjs). true = página vista. */
    graoraizVisita?: (nova: boolean) => void;
  }
}

/**
 * Conta a página quando o site troca de página sem recarregar (links do Next).
 * A primeira página já foi contada pelo script da moldura; repetir a mesma página não soma de novo.
 */
export function ContadorVisitas() {
  const caminho = usePathname();
  useEffect(() => {
    window.graoraizVisita?.(true);
  }, [caminho]);
  return null;
}
