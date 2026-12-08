// Id da visita das páginas do site: vai no campo `sessao` dos eventos de /api/eventos (tabela app.evento).
// Chave própria: 'graoraiz:sessao' é a sessão de LOGIN do app web (token e conta, apps/mobile/src/lib/conta.ts),
// servido na mesma origem. O rastreio nunca lê, grava nem envia essa chave.
export const CHAVE_VISITA_ID = 'graoraiz:visita-id';

/** Id aleatório deste navegador para juntar os eventos do site (até 64 caracteres, o limite de /api/eventos). */
export function idDaVisita(): string {
  try {
    let id = localStorage.getItem(CHAVE_VISITA_ID);
    if (!id || !/^[\w-]{1,64}$/.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(CHAVE_VISITA_ID, id);
    }
    return id;
  } catch {
    return 'sem-armazenamento';
  }
}
