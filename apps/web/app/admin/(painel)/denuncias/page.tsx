import { MOTIVOS_DENUNCIA } from '@graoraiz/clima';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { removerAnuncioDenunciado, resolverDenuncia, suspenderConta } from '@/app/admin/acoes';
import { BotaoAcao } from '@/components/admin/botao-acao';
import { CabecalhoPagina, Cartao, Carregando, Celula, fmtDataHora, LinkTexto, Selo, Tabela, Vazio } from '@/components/admin/ui';
import { exigirAdmin } from '@/lib/admin/auth';
import { type DenunciaParaRevisar, denunciasParaRevisar } from '@/lib/moderacao';

export const metadata: Metadata = { title: 'Denúncias' };

const rotuloMotivo = (m: string) => MOTIVOS_DENUNCIA.find((x) => x.valor === m)?.rotulo ?? m;

function Alvo({ d }: { d: DenunciaParaRevisar }) {
  if (d.conversa_id) {
    return (
      <span className="block">
        <span className="font-medium">Conversa</span> com{' '}
        {d.denunciado_id ? <LinkTexto href={`/admin/usuarios/${d.denunciado_id}`}>{d.denunciado}</LinkTexto> : 'conta excluída'}
        {d.anuncio_titulo ? <span className="block text-adm-texto-2">sobre “{d.anuncio_titulo}”</span> : null}
        {d.mensagens.length ? (
          <details className="mt-1">
            <summary className="cursor-pointer text-adm-marca">Ver as {d.mensagens.length} últimas mensagens dessa pessoa</summary>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {d.mensagens.map((m, i) => (
                <li key={i} className="max-w-md break-words">
                  {m.texto} <span className="text-adm-texto-2">({fmtDataHora.format(new Date(m.em))})</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </span>
    );
  }
  return (
    <span className="block">
      <span className="font-medium">Anúncio</span>{' '}
      {d.anuncio_id && d.anuncio_situacao !== 'removido' ? (
        <a href={`/maquinas-usadas/${d.anuncio_id}`} target="_blank" rel="noopener" className="text-adm-marca hover:underline">
          {d.anuncio_titulo}
        </a>
      ) : (
        <span>{d.anuncio_titulo ?? 'excluído'} (fora do ar)</span>
      )}
      {d.denunciado_id ? (
        <span className="block text-adm-texto-2">
          de <LinkTexto href={`/admin/usuarios/${d.denunciado_id}`}>{d.denunciado}</LinkTexto>
        </span>
      ) : null}
    </span>
  );
}

async function Conteudo() {
  await exigirAdmin();
  const denuncias = await denunciasParaRevisar();
  const abertas = denuncias.filter((d) => d.situacao === 'aberta');
  const resolvidas = denuncias.filter((d) => d.situacao !== 'aberta');

  return (
    <>
      <CabecalhoPagina
        titulo="Denúncias"
        descricao={
          abertas.length
            ? `${abertas.length} ${abertas.length === 1 ? 'denúncia espera' : 'denúncias esperam'} revisão. Os termos de uso prometem resposta em até 24 horas.`
            : 'Nenhuma denúncia esperando revisão.'
        }
      />
      <Cartao>
        {abertas.length ? (
          <Tabela legenda="Denúncias abertas" cabecalho={['Quando', 'Motivo', 'O que foi denunciado', 'Quem denunciou', 'Ações']}>
            {abertas.map((d) => (
              <tr key={d.id} className="align-top hover:bg-adm-fundo">
                <Celula className="whitespace-nowrap">{fmtDataHora.format(d.criado_em)}</Celula>
                <Celula>
                  <span className="block font-medium">{rotuloMotivo(d.motivo)}</span>
                  {d.detalhe ? <span className="block max-w-xs break-words text-adm-texto-2">“{d.detalhe}”</span> : null}
                </Celula>
                <Celula>
                  <Alvo d={d} />
                </Celula>
                <Celula>
                  <LinkTexto href={`/admin/usuarios/${d.denunciante_id}`}>{d.denunciante}</LinkTexto>
                  {d.denunciante_demo ? <span className="block text-adm-texto-2">conta de demonstração</span> : null}
                </Celula>
                <Celula>
                  <span className="flex flex-wrap gap-2">
                    {!d.conversa_id && d.anuncio_id && d.anuncio_situacao !== 'removido' ? (
                      <BotaoAcao
                        acao={removerAnuncioDenunciado}
                        campos={{ id: d.anuncio_id }}
                        rotulo="Tirar anúncio do ar"
                        icone="remover"
                        variante="perigo"
                        confirmar={`Tirar do ar “${d.anuncio_titulo}”? O vendedor não consegue reativar.`}
                      />
                    ) : null}
                    {d.denunciado_id && !d.denunciado_suspenso ? (
                      <BotaoAcao
                        acao={suspenderConta}
                        campos={{ id: d.denunciado_id }}
                        rotulo="Suspender conta"
                        icone="semAdmin"
                        variante="perigo"
                        confirmar={`Suspender a conta de ${d.denunciado}? Os anúncios saem do ar e ela não manda mais mensagem.`}
                      />
                    ) : null}
                    <BotaoAcao acao={resolverDenuncia} campos={{ id: String(d.id), decisao: 'descartada' }} rotulo="Descartar" icone="desfazer" variante="secundario" />
                    <BotaoAcao acao={resolverDenuncia} campos={{ id: String(d.id), decisao: 'procedente' }} rotulo="Resolvida" icone="pago" variante="secundario" />
                  </span>
                </Celula>
              </tr>
            ))}
          </Tabela>
        ) : (
          <Vazio titulo="Tudo revisado" texto="Quando alguém denunciar um anúncio ou uma conversa no app, a denúncia aparece aqui." />
        )}
      </Cartao>

      {resolvidas.length ? (
        <div className="mt-6">
          <Cartao>
            <Tabela legenda="Denúncias resolvidas" cabecalho={['Quando', 'Motivo', 'O que foi denunciado', 'Decisão']}>
              {resolvidas.map((d) => (
                <tr key={d.id} className="align-top">
                  <Celula className="whitespace-nowrap">{fmtDataHora.format(d.criado_em)}</Celula>
                  <Celula>{rotuloMotivo(d.motivo)}</Celula>
                  <Celula>
                    <Alvo d={d} />
                  </Celula>
                  <Celula>
                    <Selo tom={d.situacao === 'procedente' ? 'ruim' : 'neutro'}>{d.situacao === 'procedente' ? 'Procedente' : 'Descartada'}</Selo>
                    {d.denunciado_suspenso && d.denunciado_id ? (
                      <span className="mt-2 block">
                        <BotaoAcao acao={suspenderConta} campos={{ id: d.denunciado_id, suspender: 'nao' }} rotulo="Tirar suspensão" icone="reativar" variante="secundario" />
                      </span>
                    ) : null}
                  </Celula>
                </tr>
              ))}
            </Tabela>
          </Cartao>
        </div>
      ) : null}
    </>
  );
}

export default function Denuncias() {
  return (
    <Suspense fallback={<Carregando />}>
      <Conteudo />
    </Suspense>
  );
}
