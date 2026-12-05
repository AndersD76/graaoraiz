// Roda uma vez quando o servidor sobe.
// 1) Confere a tabela de visitas (app.visita) e a cria se faltar: a publicação não depende de rodar SQL à mão.
// 2) Agenda a rotina de SEO de hora em hora chamando a própria rota /api/cron/seo (assim ela roda dentro do Next,
//    com cache e invalidação funcionando). Sem CRON_SECRET, não agenda.

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.DATABASE_URL) {
    // 10 s depois de subir (no meio da subida o servidor ainda está ocupado e a conexão pode esgotar o tempo).
    // Sem esperar: banco lento não segura nada, e a rota /api/visita confere sozinha se o primeiro aviso chegar antes.
    const { garantirTabelaVisita } = await import('./lib/visitas');
    setTimeout(() => void garantirTabelaVisita(), 10_000).unref();
  }
  const segredo = process.env.CRON_SECRET;
  if (!segredo || segredo.length < 24 || process.env.ROTINA_SEO === 'desligada') return;
  const porta = process.env.PORT || '3000';
  const chamar = () =>
    fetch(`http://127.0.0.1:${porta}/api/cron/seo`, { headers: { authorization: `Bearer ${segredo}` }, signal: AbortSignal.timeout(30_000) }).catch(
      (e: unknown) => console.error('[seo] agendador não alcançou a rota:', e instanceof Error ? e.message : e),
    );
  // Primeira rodada 2 minutos depois de subir (o servidor já está atendendo); depois, de hora em hora.
  setTimeout(() => {
    void chamar();
    setInterval(() => void chamar(), 60 * 60 * 1000).unref();
  }, 2 * 60 * 1000).unref();
}
