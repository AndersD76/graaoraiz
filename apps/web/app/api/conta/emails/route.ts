import { descadastroValido } from '@/lib/ciclo-emails';
import { banco } from '@/lib/contas';

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function descadastrar(request: Request): Promise<boolean> {
  const u = new URL(request.url);
  const c = u.searchParams.get('c') ?? '';
  const t = u.searchParams.get('t') ?? '';
  if (!ID.test(c) || !t || t.length > 100 || !descadastroValido(c, t)) return false;
  await banco().query('update app.conta set dicas_email_desligadas_em = coalesce(dicas_email_desligadas_em, now()) where id = $1', [c]);
  return true;
}

function pagina(ok: boolean): Response {
  const texto = ok
    ? 'Pronto: você não recebe mais dicas do Grão Raiz por e-mail. Avisos de mensagem nos classificados e a recuperação de senha continuam.'
    : 'Este link de descadastro não vale. Abra o último e-mail que recebeu e tente pelo link dele.';
  return new Response(
    `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Grão Raiz</title><body style="font-family:system-ui,sans-serif;max-width:560px;margin:48px auto;padding:0 16px;line-height:1.5"><h1 style="font-size:22px">Grão Raiz</h1><p>${texto}</p><p><a href="/">Abrir o Grão Raiz</a></p></body></html>`,
    { status: ok ? 200 : 400, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } },
  );
}

/** GET /api/conta/emails?c=&t=: link de descadastro das dicas por e-mail (boas-vindas e lembrete do talhão). */
export async function GET(request: Request) {
  try {
    return pagina(await descadastrar(request));
  } catch {
    return pagina(false);
  }
}

/** POST: descadastro em 1 clique pelo próprio programa de e-mail (List-Unsubscribe-Post). */
export async function POST(request: Request) {
  try {
    return (await descadastrar(request)) ? new Response(null, { status: 204 }) : new Response(null, { status: 400 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
