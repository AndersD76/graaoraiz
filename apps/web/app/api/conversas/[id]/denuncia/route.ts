import { contaDaRequisicao, erro, json, lerCorpo, preflight } from '@/lib/contas';
import { conversaIdValido } from '@/lib/conversas';
import { criarLimite } from '@/lib/limite';
import { bloquearNaConversa, denunciarConversa, esquemaDenuncia } from '@/lib/moderacao';
import { registrarEvento } from '@/lib/telemetria';
import { primeiraMensagem } from '@/lib/validacao';

const permitido = criarLimite({ max: 20, janelaMs: 24 * 60 * 60 * 1000 });

export const OPTIONS = preflight;

/** POST /api/conversas/<id>/denuncia { motivo, detalhe?, bloquear? } → { ok }: denuncia a outra pessoa (e bloqueia, se pedir). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!conversaIdValido(id)) return erro(404, 'Conversa não encontrada.');
  const lido = await lerCorpo(request, 1_500);
  if ('falha' in lido) return lido.falha;
  const validacao = esquemaDenuncia.safeParse(lido.corpo);
  if (!validacao.success) return erro(400, primeiraMensagem(validacao.error));
  const bloquear = (lido.corpo as { bloquear?: unknown } | null)?.bloquear === true;
  try {
    const auth = await contaDaRequisicao(request);
    if ('falha' in auth) return auth.falha;
    if (!permitido(auth.conta.id)) return erro(429, 'Muitas denúncias seguidas. Espere um pouco e tente de novo.');
    if (!(await denunciarConversa(id, auth.conta.id, validacao.data))) return erro(404, 'Conversa não encontrada.');
    if (bloquear) await bloquearNaConversa(id, auth.conta.id, true);
    registrarEvento({ nome: 'chat_reported', origem: 'servidor', contaId: auth.conta.id, propriedades: { conversa: id, motivo: validacao.data.motivo, bloqueou: bloquear } });
    return json({ ok: true }, 201);
  } catch (e) {
    console.error('[moderacao] falha ao denunciar conversa:', e instanceof Error ? e.message : e);
    return erro(503, 'Não deu para mandar a denúncia agora. Tente de novo.');
  }
}
