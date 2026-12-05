import { contaDaRequisicao, erro, json, lerCorpo, preflight } from '@/lib/contas';
import { conversaIdValido } from '@/lib/conversas';
import { bloquearNaConversa } from '@/lib/moderacao';

export const OPTIONS = preflight;

/** POST /api/conversas/<id>/bloqueio { bloquear: boolean } → { ok }: bloqueia ou desbloqueia a outra pessoa. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!conversaIdValido(id)) return erro(404, 'Conversa não encontrada.');
  const lido = await lerCorpo(request, 200);
  if ('falha' in lido) return lido.falha;
  const bloquear = (lido.corpo as { bloquear?: unknown } | null)?.bloquear;
  if (typeof bloquear !== 'boolean') return erro(400, 'Diga se é para bloquear ou desbloquear.');
  try {
    const auth = await contaDaRequisicao(request);
    if ('falha' in auth) return auth.falha;
    if (!(await bloquearNaConversa(id, auth.conta.id, bloquear))) return erro(404, 'Conversa não encontrada.');
    return json({ ok: true });
  } catch (e) {
    console.error('[moderacao] falha ao bloquear:', e instanceof Error ? e.message : e);
    return erro(503, 'Não deu para salvar agora. Tente de novo.');
  }
}
