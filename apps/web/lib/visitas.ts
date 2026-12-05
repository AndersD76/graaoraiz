// Contagem de visitas sem cookie (site e app no navegador): uma linha por aba em app.visita.
// O navegador manda só um número aleatório da aba (sessionStorage), a página e a origem da visita
// (lib/visitas-cliente.mjs). Aqui não entra IP, user-agent nem conta: o user-agent é olhado só para
// descartar robôs. O Prospecta lê apenas a contagem por dia.
import { z } from 'zod';
import { banco } from '@/lib/contas';
import { SITE_URL } from '@/lib/config';

/** Mesmo bloco de db/contas.sql (o teste confere). Roda sozinho quando o servidor sobe (instrumentation.ts). */
export const DDL_VISITA = `create table if not exists app.visita (
  id            bigserial   primary key,
  sid           text        not null unique check (char_length(sid) between 8 and 64),
  inicio        timestamptz not null default now(),
  ultimo        timestamptz not null default now(),
  landing       text        not null default '' check (char_length(landing) <= 300),
  paginas       integer     not null default 1 check (paginas >= 0),
  canal         text        not null default 'direto' check (canal in ('busca', 'ia', 'social', 'direto', 'referencia')),
  ref_host      text        not null default '' check (char_length(ref_host) <= 120),
  utm_source    text        not null default '' check (char_length(utm_source) <= 100),
  utm_medium    text        not null default '' check (char_length(utm_medium) <= 100),
  utm_campaign  text        not null default '' check (char_length(utm_campaign) <= 150),
  interno       boolean     not null default false
);
create index if not exists visita_inicio on app.visita (inicio);
comment on table app.visita is 'Visitas sem cookie: uma linha por aba (sid aleatório do sessionStorage). Sem IP, user-agent nem conta.';`;

export type CanalVisita = 'busca' | 'ia' | 'social' | 'direto' | 'referencia';

// Robôs e ferramentas que rodam JavaScript (os que não rodam nem chegam a mandar o aviso). Nome de app de
// mensagem fica de fora: o navegador interno do Telegram, por exemplo, é gente (os robôs deles caem em "bot").
const ROBO =
  /bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|preview|facebookexternalhit|uptime|pingdom|statuscake|monitor|phantom|selenium|puppeteer|playwright|webdriver|curl\/|wget|python|java\/|okhttp|go-http|axios|node-fetch|undici|httpclient|scrapy|ahrefs|semrush|bytespider|embedly/i;

/** Sem user-agent, ou com cara de robô: não conta. */
export function ehRobo(userAgent: string | null | undefined): boolean {
  return !userAgent || ROBO.test(userAgent);
}

const IA = /(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|claude\.ai|meta\.ai|deepseek\.com|grok\.com)$/;
const FONTE_IA = /^(chatgpt|openai|perplexity|gemini|copilot|claude|meta\.?ai|deepseek|grok)/;
const BUSCA = /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.com|ecosia\.org|yandex\.[a-z.]+|baidu\.com|search\.brave\.com|startpage\.com)$|googlequicksearchbox/;
const FONTE_BUSCA = /^(google|bing|duckduckgo|yahoo|ecosia|yandex|baidu|brave)$/;
const SOCIAL =
  /(^|\.)(facebook\.com|fb\.me|instagram\.com|threads\.net|linkedin\.com|lnkd\.in|t\.co|x\.com|twitter\.com|youtube\.com|youtu\.be|tiktok\.com|whatsapp\.com|wa\.me|pinterest\.com|kwai\.com|t\.me|telegram\.org)$/;
const FONTE_SOCIAL = /^(facebook|fb|instagram|ig|threads|linkedin|twitter|x|youtube|tiktok|whatsapp|wa|pinterest|kwai|telegram)$/;
const MEIO_SOCIAL = /^(social|organic_social|social_organic|video|whatsapp)$/;

/** Origem resumida da visita: busca, ia, social, referencia (outro site ou link com campanha) ou direto. */
export function canalResumido(refHost: string, utmSource: string, utmMedium: string): CanalVisita {
  const fonte = utmSource.toLowerCase();
  const meio = utmMedium.toLowerCase();
  if (IA.test(refHost) || FONTE_IA.test(fonte) || IA.test(fonte)) return 'ia';
  if (meio === 'organic' || meio === 'seo' || BUSCA.test(refHost) || (FONTE_BUSCA.test(fonte) && !meio)) return 'busca';
  if (MEIO_SOCIAL.test(meio) || FONTE_SOCIAL.test(fonte) || SOCIAL.test(fonte) || SOCIAL.test(refHost)) return 'social';
  if (refHost || fonte) return 'referencia';
  return 'direto';
}

function semWww(host: string): string {
  return host.toLowerCase().replace(/^www\./, '');
}

/** Só o domínio de quem mandou a visita; vazio quando não há ou quando é o próprio site. */
export function hostDeOrigem(ref: string, hostsProprios: string[]): string {
  if (!ref) return '';
  let host = '';
  try {
    host = new URL(ref).hostname.toLowerCase();
  } catch {
    return '';
  }
  if (!host || hostsProprios.some((h) => h && semWww(h) === semWww(host))) return '';
  return host.slice(0, 120);
}

/** Caminho limpo (sem ?, # nem barra no fim) e só de página pública; null para painel e rotas internas. */
export function paginaPublica(pagina: string): string | null {
  const caminho = pagina.split(/[?#]/)[0].slice(0, 300);
  if (!caminho.startsWith('/') || caminho.startsWith('//')) return null;
  if (/^\/(admin|api|_next|_expo|assets)(\/|$)/.test(caminho)) return null;
  return caminho.length > 1 ? caminho.replace(/\/+$/, '') || '/' : '/';
}

const texto = (max: number) => z.string().max(max).optional().default('');

const esquema = z
  .object({
    sid: z.string().regex(/^[A-Za-z0-9-]{8,64}$/),
    pagina: z.string().min(1).max(300),
    ref: texto(300),
    utm_source: texto(100),
    utm_medium: texto(100),
    utm_campaign: texto(150),
    nova: z.boolean().optional().default(true),
    interno: z.boolean().optional().default(false),
  })
  .strip();

export interface Visita {
  sid: string;
  pagina: string;
  nova: boolean;
  interno: boolean;
  canal: CanalVisita;
  refHost: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

/** Corpo do aviso já validado e resumido, ou null (inválido, painel ou rota interna). */
export function lerVisita(corpo: unknown, hostsProprios: string[]): Visita | null {
  const r = esquema.safeParse(corpo);
  if (!r.success) return null;
  const pagina = paginaPublica(r.data.pagina);
  if (!pagina) return null;
  const refHost = hostDeOrigem(r.data.ref, hostsProprios);
  const utmSource = r.data.utm_source.trim();
  const utmMedium = r.data.utm_medium.trim();
  return {
    sid: r.data.sid,
    pagina,
    nova: r.data.nova,
    interno: r.data.interno,
    canal: canalResumido(refHost, utmSource, utmMedium),
    refHost,
    utmSource,
    utmMedium,
    utmCampaign: r.data.utm_campaign.trim(),
  };
}

/** Hosts do próprio site (o do pedido e o do endereço público), para não contar navegação interna como origem. */
export function hostsDoSite(hostDoPedido: string | null): string[] {
  const hosts = [hostDoPedido?.split(':')[0] ?? ''];
  try {
    hosts.push(new URL(SITE_URL).hostname);
  } catch {
    // SITE_URL sempre é um endereço; se não for, fica só o host do pedido.
  }
  return hosts.filter(Boolean);
}

let pronta: Promise<boolean> | null = null;
let falhouEm = 0;

/**
 * Cria app.visita se ainda não existir (uma consulta barata por processo; só roda o DDL na primeira vez).
 * Falha não derruba nada: registra a mensagem e tenta de novo depois de 30 segundos.
 */
export function garantirTabelaVisita(): Promise<boolean> {
  if (pronta) return pronta;
  if (falhouEm && Date.now() - falhouEm < 30_000) return Promise.resolve(false);
  pronta = (async () => {
    const db = banco();
    const r = await db.query<{ existe: boolean }>(`select to_regclass('app.visita') is not null as existe`);
    if (!r.rows[0]?.existe) await db.query(DDL_VISITA);
    falhouEm = 0;
    return true;
  })().catch((e: unknown) => {
    pronta = null;
    falhouEm = Date.now();
    console.error('[visitas] não deu para conferir ou criar app.visita:', e instanceof Error ? e.message : e);
    return false;
  });
  return pronta;
}

/**
 * Página nova: cria a visita da aba ou soma uma página. Aviso sem página nova (aba saindo da tela):
 * só atualiza a hora do fim de uma visita que já existe. Origem e página de entrada ficam as do começo.
 */
export async function registrarVisita(v: Visita): Promise<void> {
  if (!(await garantirTabelaVisita())) return;
  if (!v.nova) {
    await banco().query('update app.visita set ultimo = now(), interno = interno or $2 where sid = $1', [v.sid, v.interno]);
    return;
  }
  await banco().query(
    `insert into app.visita (sid, landing, canal, ref_host, utm_source, utm_medium, utm_campaign, interno)
     values ($1, $2, $3, $4, $5, $6, $7, $8)
     on conflict (sid) do update set ultimo = now(), paginas = least(app.visita.paginas + 1, 100000),
       interno = app.visita.interno or excluded.interno`,
    [v.sid, v.pagina, v.canal, v.refHost, v.utmSource, v.utmMedium, v.utmCampaign, v.interno],
  );
}
