import type { Metadata } from 'next';
import Link from 'next/link';

import { Autoria, ChamadaApp, JsonLd, Trilha } from '@/components/seo/pecas';
import levantamento from '@/data/levantamento-chuva-2026-11.json';
import { metadadosPagina } from '@/lib/metadados';
import { absoluta } from '@/lib/seo';
import { NOME_ESTADO } from '@/lib/ufs';

/**
 * Levantamento próprio (dado que outros sites podem citar): chuva acumulada de 1 a 30/11/2026 nos municípios
 * produtores de grãos, por estado. Números gerados de uma vez (estimativa de modelo do Open-Meteo no centro de
 * cada município da PAM/IBGE) e guardados em data/levantamento-chuva-2026-11.json; nada é digitado à mão.
 */

interface Municipio {
  codigo: string;
  nome: string;
  uf: string;
  caminho: string | null;
  mm: number;
  dias: number;
}
interface Estado {
  uf: string;
  municipios: number;
  media_mm: number;
  mediana_mm: number;
  dias_chuva_media: number;
  maior: Municipio;
  menor: Municipio;
}
interface Levantamento {
  titulo: string;
  periodo: { inicio: string; fim: string };
  gerado_em: string;
  fonte: string;
  universo: string;
  municipios: number;
  brasil: { media_mm: number; mediana_mm: number; dias_chuva_media: number };
  estados: Estado[];
}

const L = levantamento as Levantamento;
const CAMINHO = '/dados/chuva-novembro-2026';
const mm = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const um = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const int = new Intl.NumberFormat('pt-BR');
const dataBr = (iso: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
const nomeUf = (uf: string) => NOME_ESTADO[uf] ?? uf;

// Estados com poucos municípios produtores ficam na tabela, mas o destaque do texto usa só os com 10 ou mais.
const comBase = L.estados.filter((e) => e.municipios >= 10);
const maisChuva = comBase[0];
const menosChuva = comBase[comBase.length - 1];

const RESPOSTA = `Em novembro de 2026, a chuva acumulada estimada nos ${int.format(L.municipios)} municípios produtores de grãos do Brasil teve média de ${mm.format(L.brasil.media_mm)} mm e mediana de ${mm.format(L.brasil.mediana_mm)} mm, com ${um.format(L.brasil.dias_chuva_media)} dias de chuva (1 mm ou mais) em média. Entre os estados com pelo menos 10 municípios produtores, ${nomeUf(maisChuva.uf)} teve a maior média (${mm.format(maisChuva.media_mm)} mm) e ${nomeUf(menosChuva.uf)}, a menor (${mm.format(menosChuva.media_mm)} mm).`;

const CITACAO = `Grão Raiz. ${L.titulo}. Levantamento a partir de dados do Open-Meteo (CC BY 4.0), ${L.municipios.toLocaleString('pt-BR')} municípios. Disponível em ${absoluta(CAMINHO)}. Acesso em: ${dataBr(L.gerado_em)}.`;

export const metadata: Metadata = metadadosPagina({
  titulo: 'Chuva em novembro de 2026 nos municípios de grãos, por estado',
  tituloAbsoluto: true,
  descricao: `Chuva acumulada estimada de 1 a 30 de novembro de 2026 em ${int.format(L.municipios)} municípios produtores de grãos: média, mediana e dias de chuva por estado.`,
  caminho: CAMINHO,
});

function Barras() {
  const max = Math.max(...L.estados.map((e) => e.media_mm));
  const linha = 22;
  const rotulo = 34;
  const largura = 640;
  const area = largura - rotulo - 70;
  const altura = L.estados.length * linha + 8;
  return (
    <figure className="mt-8">
      <svg viewBox={`0 0 ${largura} ${altura}`} role="img" aria-labelledby="grafico-titulo" className="w-full">
        <title id="grafico-titulo">Chuva acumulada média em novembro de 2026 por estado, em milímetros</title>
        {L.estados.map((e, i) => {
          const w = Math.max(2, (e.media_mm / max) * area);
          const y = i * linha + 4;
          return (
            <g key={e.uf}>
              <text x={0} y={y + 14} fontSize={12} fill="currentColor">
                {e.uf}
              </text>
              <rect x={rotulo} y={y + 3} width={w} height={14} rx={3} className="fill-marca" />
              <text x={rotulo + w + 6} y={y + 14} fontSize={12} fill="currentColor">
                {mm.format(e.media_mm)} mm
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-sm text-texto-2">Média da chuva acumulada nos municípios produtores de grãos de cada estado, de 1 a 30 de novembro de 2026.</figcaption>
    </figure>
  );
}

function Municipio({ m }: { m: Municipio }) {
  const texto = `${m.nome} (${mm.format(m.mm)} mm)`;
  return m.caminho ? (
    <Link href={m.caminho} className="underline-offset-2 hover:underline">
      {texto}
    </Link>
  ) : (
    <>{texto}</>
  );
}

export default function LevantamentoChuva() {
  return (
    <article className="mx-auto max-w-4xl px-4 py-10 sm:py-14">
      <Trilha itens={[{ nome: 'Chuva em novembro de 2026', caminho: CAMINHO }]} />
      <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-marca">Levantamento Grão Raiz</p>
      <h1 className="mt-1 text-3xl font-bold sm:text-4xl">Chuva em novembro de 2026 nos municípios produtores de grãos</h1>
      <p className="mt-4 text-lg leading-relaxed">{RESPOSTA}</p>
      <Autoria revisadoEm={L.gerado_em} />

      <Barras />

      <h2 className="mt-10 text-2xl font-bold">Por estado</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <caption className="sr-only">Chuva acumulada de 1 a 30 de novembro de 2026 por estado</caption>
          <thead>
            <tr className="border-b border-linha text-xs uppercase tracking-wide text-texto-2">
              <th scope="col" className="py-2 pr-3">Estado</th>
              <th scope="col" className="py-2 pr-3 text-right">Municípios</th>
              <th scope="col" className="py-2 pr-3 text-right">Média</th>
              <th scope="col" className="py-2 pr-3 text-right">Mediana</th>
              <th scope="col" className="py-2 pr-3 text-right">Dias de chuva</th>
              <th scope="col" className="py-2 pr-3">Mais chuva</th>
              <th scope="col" className="py-2">Menos chuva</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linha">
            {L.estados.map((e) => (
              <tr key={e.uf}>
                <th scope="row" className="py-2 pr-3 font-semibold">
                  {nomeUf(e.uf)}
                </th>
                <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">{int.format(e.municipios)}</td>
                <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">{mm.format(e.media_mm)} mm</td>
                <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">{mm.format(e.mediana_mm)} mm</td>
                <td className="whitespace-nowrap py-2 pr-3 text-right tabular-nums">{um.format(e.dias_chuva_media)}</td>
                <td className="py-2 pr-3">
                  <Municipio m={e.maior} />
                </td>
                <td className="py-2">
                  <Municipio m={e.menor} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-texto-2">Dias de chuva: média, por município, dos dias com 1 mm ou mais. Estados com menos de 10 municípios produtores têm base pequena: compare com cuidado.</p>

      <h2 className="mt-10 text-2xl font-bold">Como foi feito</h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed">
        <li>
          <strong>Quais municípios:</strong> {L.universo.toLowerCase()}, {int.format(L.municipios)} com dado completo nos 30 dias.
        </li>
        <li>
          <strong>Que chuva:</strong> a soma da chuva diária de {dataBr(L.periodo.inicio)} a {dataBr(L.periodo.fim)} no centro de cada município (malha do IBGE), estimada por modelos meteorológicos e servida pelo Open-Meteo (CC BY 4.0). É
          estimativa, não leitura de pluviômetro: a chuva de verdade varia de uma lavoura para outra.
        </li>
        <li>
          <strong>Por estado:</strong> média e mediana entre os municípios produtores, sem ponderar pela área plantada.
        </li>
        <li>
          <strong>Quando:</strong> números gerados em {dataBr(L.gerado_em)}.
        </li>
      </ul>
      <p className="mt-4 leading-relaxed">
        O que é chuva acumulada e como ler o número na previsão:{' '}
        <Link href="/glossario/chuva-acumulada" className="font-semibold text-marca underline-offset-2 hover:underline">
          precipitação acumulada
        </Link>{' '}
        e{' '}
        <Link href="/glossario/milimetro-de-chuva" className="font-semibold text-marca underline-offset-2 hover:underline">
          quanto vale 1 mm de chuva
        </Link>
        . A previsão da semana para cada município está em{' '}
        <Link href="/hora-de-pulverizar" className="font-semibold text-marca underline-offset-2 hover:underline">
          hora de pulverizar
        </Link>
        .
      </p>

      <h2 className="mt-10 text-2xl font-bold">Como citar</h2>
      <p className="mt-2 text-texto-2">Pode usar estes números em reportagem, aula ou relatório, citando a fonte com o link:</p>
      <blockquote className="mt-3 rounded-2xl bg-superficie p-5 leading-relaxed">{CITACAO}</blockquote>

      <ChamadaApp texto="A chuva prevista hora a hora no ponto exato da sua lavoura, grátis." origem="dados-chuva-novembro-2026" />

      <JsonLd
        dados={{
          '@context': 'https://schema.org',
          '@type': 'Dataset',
          name: L.titulo,
          description: RESPOSTA,
          url: absoluta(CAMINHO),
          temporalCoverage: `${L.periodo.inicio}/${L.periodo.fim}`,
          spatialCoverage: { '@type': 'Place', name: 'Brasil' },
          variableMeasured: 'Chuva acumulada (mm)',
          isBasedOn: 'https://open-meteo.com/',
          license: 'https://creativecommons.org/licenses/by/4.0/',
          creator: { '@type': 'Organization', name: 'Grão Raiz', url: absoluta('/') },
          dateModified: L.gerado_em,
        }}
      />
    </article>
  );
}
