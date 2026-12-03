import { timingSafeEqual } from 'node:crypto';

/**
 * Chave de serviço do painel de crescimento: o Prospecta (aba Crescimento, no PC do dono) busca
 * /admin/crescimento e manda as ações com o cabeçalho X-Admin-Key = ADMIN_API_KEY do Railway.
 * Sem a variável (ou curta demais), nenhuma chave vale.
 */
export function chaveServicoValida(chave: string | null | undefined): boolean {
  const esperada = process.env.ADMIN_API_KEY;
  if (!esperada || esperada.length < 32 || !chave) return false;
  const a = Buffer.from(chave);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}
