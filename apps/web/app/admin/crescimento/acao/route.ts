import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

import { adminAtual } from '@/lib/admin/auth';
import { chaveServicoValida } from '@/lib/admin/chave-servico';
import { SITE_URL } from '@/lib/config';
import { banco } from '@/lib/contas';
import { TAREFAS } from '@/lib/crescimento/tarefas';

const STATUS_TAREFA = ['aberta', 'feita', 'adiada'];
const STATUS_ALVO = ['a_contatar', 'contatado', 'respondeu', 'link_obtido', 'descartado'];

/**
 * POST /admin/crescimento/acao (formulário): tarefa do dono (acao=tarefa, chave, status) e status da parceria
 * (acao=alvo, id, status). Pelo Prospecta (X-Admin-Key) responde JSON; pelo navegador volta para o painel.
 */
export async function POST(request: Request) {
  const viaChave = chaveServicoValida((await headers()).get('x-admin-key'));
  if (!viaChave && !(await adminAtual())) return NextResponse.json({ ok: false, error: 'não autorizado' }, { status: 401 });
  const f = await request.formData().catch(() => null);
  if (!f) return NextResponse.json({ ok: false, error: 'envie um formulário' }, { status: 400 });
  const acao = String(f.get('acao') ?? '');
  const status = String(f.get('status') ?? '');
  try {
    if (acao === 'tarefa' && STATUS_TAREFA.includes(status)) {
      const chave = String(f.get('chave') ?? '');
      if (!TAREFAS.some((t) => t.chave === chave)) return NextResponse.json({ ok: false, error: 'tarefa desconhecida' }, { status: 400 });
      await banco().query(
        `insert into app.tarefa_dono (chave, status) values ($1, $2)
         on conflict (chave) do update set status = excluded.status, atualizado_em = now()`,
        [chave, status],
      );
    } else if (acao === 'alvo' && STATUS_ALVO.includes(status)) {
      const id = Number(f.get('id'));
      if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ ok: false, error: 'id inválido' }, { status: 400 });
      await banco().query('update app.seo_alvo_link set status = $1, atualizado_em = now() where id = $2', [status, id]);
    } else {
      return NextResponse.json({ ok: false, error: 'ação inválida' }, { status: 400 });
    }
  } catch (e) {
    console.error('[crescimento] ação falhou:', e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, error: 'não gravou' }, { status: 500 });
  }
  if (viaChave) return NextResponse.json({ ok: true });
  return NextResponse.redirect(new URL('/admin/crescimento', SITE_URL.startsWith('https://') ? SITE_URL : request.url), 303);
}
