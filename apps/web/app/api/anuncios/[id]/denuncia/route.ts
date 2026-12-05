import { contaDaRequisicao, erro, json, lerCorpo, preflight } from '@/lib/contas';
import { criarLimite } from '@/lib/limite';
import { idValido } from '@/lib/maquinas';
import { denunciarAnuncio, esquemaDenuncia } from '@/lib/moderacao';
import { registrarEvento } from '@/lib/telemetria';
import { primeiraMensagem } from '@/lib/validacao';

// Freio contra denúncia em massa: 20 por dia por conta.
const permitido = criarLimite({ max: 20, janelaMs: 24 * 60 * 60 * 1000 });

export const OPTIONS = preflight;

/**
 * POST /api/anuncios/<id>/denuncia { motivo, detalhe? } → { ok }. Só com conta; a de demonstração também pode,
 * para o revisor da loja testar (o painel mostra que veio dela).
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idValido(id)) return erro(404, 'Anúncio não encontrado.');
  const lido = await lerCorpo(request, 1_500);
  if ('falha' in lido) return lido.falha;
  const validacao = esquemaDenuncia.safeParse(lido.corpo);
  if (!validacao.success) return erro(400, primeiraMensagem(validacao.error));
  try {
    const auth = await contaDaRequisicao(request);
    if ('falha' in auth) return auth.falha;
    if (!permitido(auth.conta.id)) return erro(429, 'Muitas denúncias seguidas. Espere um pouco e tente de novo.');
    const r = await denunciarAnuncio(id, auth.conta.id, validacao.data);
    if (r === 'fora') return erro(404, 'Este anúncio já saiu do ar.');
    if (r === 'proprio') return erro(400, 'Este anúncio é seu.');
    registrarEvento({ nome: 'listing_reported', origem: 'servidor', contaId: auth.conta.id, propriedades: { anuncio: id, motivo: validacao.data.motivo } });
    return json({ ok: true }, 201);
  } catch (e) {
    console.error('[moderacao] falha ao denunciar anúncio:', e instanceof Error ? e.message : e);
    return erro(503, 'Não deu para mandar a denúncia agora. Tente de novo.');
  }
}
