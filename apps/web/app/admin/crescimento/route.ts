import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

import { adminAtual } from '@/lib/admin/auth';
import { chaveServicoValida } from '@/lib/admin/chave-servico';
import { SITE_URL } from '@/lib/config';
import { banco } from '@/lib/contas';
import { funil30, historicoMudancas, oportunidadesGsc, parceriasAContatar, semana, tarefasDoDono } from '@/lib/crescimento/painel';
import { paginaCrescimento } from '@/lib/crescimento/html';
import { denunciasAbertas } from '@/lib/moderacao';

/**
 * GET /admin/crescimento: painel de crescimento em HTML puro. Abre com a sessão do /admin ou com a chave de
 * serviço (X-Admin-Key = ADMIN_API_KEY), que é como o Prospecta mostra o painel na aba Crescimento.
 * Sem uma nem outra, vai para a entrada do painel (o Prospecta entende o redirecionamento como chave recusada).
 */
export async function GET(request: Request) {
  const viaChave = chaveServicoValida((await headers()).get('x-admin-key'));
  if (!viaChave && !(await adminAtual())) {
    return NextResponse.redirect(new URL('/admin/entrar', SITE_URL.startsWith('https://') ? SITE_URL : request.url), 307);
  }
  const [tarefas, funil, gsc, s, parcerias, historico, parados, denuncias] = await Promise.all([
    tarefasDoDono(),
    funil30(),
    oportunidadesGsc(),
    semana(),
    parceriasAContatar(),
    historicoMudancas(),
    banco().query<{ n: number }>("select count(*)::int as n from app.seo_texto where status = 'rascunho'"),
    denunciasAbertas(),
  ]);
  const html = paginaCrescimento({ agora: new Date(), tarefas, funil, gsc, semana: s, parcerias, textosParados: parados.rows[0]?.n ?? 0, historico, denuncias });
  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
  });
}
