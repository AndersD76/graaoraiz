import { criarLimite, ipDaRequisicao } from '@/lib/limite';
import { ehRobo, hostsDoSite, lerVisita, registrarVisita } from '@/lib/visitas';

// O aviso cabe com folga em 2 KB (sid, página, origem e UTM já cortados no navegador).
const LIMITE_BYTES = 2_000;
// Freio contra enxurrada: 300 avisos por 10 minutos por IP (o IP fica só na memória do freio, nunca no banco).
const permitido = criarLimite({ max: 300, janelaMs: 10 * 60 * 1000 });

function semConteudo(): Response {
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * POST /api/visita { sid, pagina, ref?, utm_source?, utm_medium?, utm_campaign?, nova?, interno? } → 204, sempre.
 * Mandado por navigator.sendBeacon (lib/visitas-cliente.mjs). Robô, corpo grande ou inválido e painel não contam;
 * falha do banco não aparece para o visitante.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    if (ehRobo(request.headers.get('user-agent'))) return semConteudo();
    if (!permitido(ipDaRequisicao(request))) return semConteudo();
    if (Number(request.headers.get('content-length') ?? 0) > LIMITE_BYTES) return semConteudo();
    const bruto = await request.text();
    if (bruto.length > LIMITE_BYTES) return semConteudo();
    let corpo: unknown;
    try {
      corpo = JSON.parse(bruto);
    } catch {
      return semConteudo();
    }
    const visita = lerVisita(corpo, hostsDoSite(request.headers.get('host')));
    if (!visita) return semConteudo();
    // Fora de produção (next dev, testes locais) a visita é sempre interna.
    if (process.env.NODE_ENV !== 'production') visita.interno = true;
    await registrarVisita(visita);
  } catch (e) {
    // Só a mensagem do erro: nada do corpo do aviso vai para o log.
    console.error('[visitas] falha ao gravar:', e instanceof Error ? e.message : e);
  }
  return semConteudo();
}
