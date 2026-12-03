import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Autoria, ChamadaApp, Fontes, JsonLd, Perguntas, Trilha } from '@/components/seo/pecas';
import { Rastreio } from '@/components/seo/rastreio';
import { metadadosPagina } from '@/lib/metadados';
import { absoluta } from '@/lib/seo';
import { CLUSTERS, clusterValido } from '@/lib/seo/config';
import { descricaoTermo, PROXIMO_PASSO, termoPublicado, termosPublicados, tituloTermo } from '@/lib/seo/paginas';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return [{ slug: 'exemplo-inexistente' }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const t = await termoPublicado(slug);
  if (!t) return { title: 'Termo não encontrado', robots: { index: false } };
  return metadadosPagina({ titulo: tituloTermo(t), tituloAbsoluto: true, descricao: descricaoTermo(t), caminho: `/glossario/${t.slug}` });
}


async function Conteudo({ params }: Props) {
  const { slug } = await params;
  const t = await termoPublicado(slug);
  if (!t) notFound();
  const todos = await termosPublicados();
  const relacionados = t.relacionados.map((s) => todos.find((x) => x.slug === s)).filter((x): x is NonNullable<typeof x> => Boolean(x));
  const mesmoCluster = todos.filter((x) => x.cluster === t.cluster && x.slug !== t.slug && !t.relacionados.includes(x.slug)).slice(0, 6);
  const caminho = `/glossario/${t.slug}`;
  const nomeCluster = clusterValido(t.cluster) ? CLUSTERS[t.cluster] : t.cluster;
  const passo = PROXIMO_PASSO[t.cluster];

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      <Rastreio contexto={{ page_type: 'glossario', cluster: t.cluster, consulta_alvo: t.consulta, isca_id: t.cluster === 'pulverizacao' ? 'calculadora-delta-t' : 'app-talhao' }} />
      <Trilha itens={[{ nome: 'Glossário', caminho: '/glossario' }, { nome: t.termo, caminho }]} />
      <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-marca">{nomeCluster}</p>
      <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{t.tituloSeo ?? `${t.termo}: o que é`}</h1>
      <p className="mt-4 text-lg leading-relaxed">{t.respostaDireta}</p>
      <Autoria revisadoEm={t.revisadoEm} />

      {/* Próximo passo logo depois da resposta: quem chegou pela busca age sem rolar a página. */}
      {passo ? (
        <div data-isca={t.cluster === 'pulverizacao' ? 'calculadora-delta-t' : undefined} className="mt-6 rounded-2xl border border-marca/30 bg-marca-clara p-5">
          <p className="font-bold">{passo.texto}</p>
          <p className="mt-1 text-texto-2">{passo.detalhe}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* <a> e não <Link>: o app web é um arquivo estático, não uma página do Next. */}
            <a
              href={passo.noApp ? `${passo.href}?utm_source=site&utm_medium=referral&utm_campaign=${encodeURIComponent(`glossario-${t.slug}`)}` : passo.href}
              data-cta-produto={passo.noApp ? `glossario-${t.slug}` : undefined}
              className="inline-flex min-h-11 items-center rounded-xl bg-marca px-5 font-semibold text-white hover:bg-marca-escura"
            >
              {passo.botao}
            </a>
            {passo.outro ? (
              <Link href={passo.outro.href} className="font-semibold text-marca underline-offset-2 hover:underline">
                {passo.outro.texto} →
              </Link>
            ) : null}
          </div>
        </div>
      ) : null}

      {t.cluster === 'chuva' ? (
        <p className="mt-4">
          <Link href="/dados/chuva-novembro-2026" className="font-semibold text-marca underline-offset-2 hover:underline">
            Levantamento: quanto choveu em novembro de 2026 nos municípios de grãos, por estado →
          </Link>
        </p>
      ) : null}

      <div className="mt-8 space-y-4 leading-relaxed">
        {t.explicacao.split(/\n{2,}/).map((p) => (
          <p key={p.slice(0, 40)}>{p}</p>
        ))}
      </div>

      <section aria-labelledby="exemplo-titulo" className="mt-10 rounded-2xl bg-superficie p-5">
        <h2 id="exemplo-titulo" className="text-xl font-bold">
          Na prática
        </h2>
        <p className="mt-2 leading-relaxed">{t.exemplo}</p>
      </section>

      <Perguntas perguntas={t.perguntas} />

      {relacionados.length || mesmoCluster.length ? (
        <section aria-labelledby="rel-titulo" className="mt-12">
          <h2 id="rel-titulo" className="text-xl font-bold">
            Termos relacionados
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {[...relacionados, ...mesmoCluster].map((r) => (
              <li key={r.slug}>
                <Link href={`/glossario/${r.slug}`} className="inline-flex rounded-full border border-linha px-3 py-1 text-sm hover:bg-superficie">
                  {r.termo}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ChamadaApp texto="Clima, aplicação e preços da sua lavoura num app só, grátis." origem={`glossario-${t.slug}`} />
      <Fontes fontes={t.fontes} />
      <JsonLd
        dados={{
          '@context': 'https://schema.org',
          '@type': 'DefinedTerm',
          name: t.termo,
          description: t.respostaDireta,
          url: absoluta(caminho),
          inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'Glossário agrícola do Grão Raiz', url: absoluta('/glossario') },
        }}
      />
    </article>
  );
}

export default function TermoGlossario(props: Props) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl px-4 py-14 text-texto-2">Carregando…</div>}>
      <Conteudo {...props} />
    </Suspense>
  );
}
