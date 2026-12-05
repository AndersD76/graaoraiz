import { MAX_DETALHE_DENUNCIA, MOTIVOS_DENUNCIA, type MotivoDenuncia } from '@graoraiz/clima';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Aviso, Botao, Campo, Cartao, Chip, Interruptor, T, Tela } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { ErroConta } from '@/lib/conta';
import { denunciarConversa } from '@/lib/conversas';
import { informar } from '@/lib/dialogo';
import { denunciarAnuncio } from '@/lib/maquinas';

/**
 * Denúncia de anúncio ou de conversa (golpe, ofensa, produto proibido…). Vai para a fila de moderação do
 * Grão Raiz, revisada em até 24 horas. Na conversa, dá para bloquear a pessoa na mesma hora.
 */
export default function DenunciarScreen() {
  const { tipo, id, nome } = useLocalSearchParams<{ tipo: 'anuncio' | 'conversa'; id: string; nome?: string }>();
  const router = useRouter();
  const conversa = tipo === 'conversa';
  const [motivo, setMotivo] = useState<MotivoDenuncia | null>(null);
  const [detalhe, setDetalhe] = useState('');
  const [bloquear, setBloquear] = useState(true);
  const [mandando, setMandando] = useState(false);

  const mandar = async () => {
    if (!motivo || !id || mandando) return;
    setMandando(true);
    try {
      if (conversa) await denunciarConversa(id, motivo, detalhe, bloquear);
      else await denunciarAnuncio(id, motivo, detalhe);
      informar(
        'Denúncia recebida',
        conversa && bloquear
          ? `Obrigado. ${nome ?? 'A pessoa'} foi bloqueada e não manda mais mensagem para você. O Grão Raiz revisa a denúncia em até 24 horas.`
          : 'Obrigado. O Grão Raiz revisa em até 24 horas e tira do ar o que desrespeitar os termos de uso.',
      );
      router.back();
    } catch (e) {
      informar('Denúncia', e instanceof ErroConta ? e.message : 'Não deu para mandar agora. Confira a conexão e tente de novo.');
    } finally {
      setMandando(false);
    }
  };

  return (
    <Tela comAbas={false} cabecalhoNativo>
      <Stack.Screen options={{ title: conversa ? 'Denunciar conversa' : 'Denunciar anúncio' }} />
      <T variante="titulo">{conversa ? `O que aconteceu na conversa${nome ? ` com ${nome}` : ''}?` : 'O que há de errado com este anúncio?'}</T>
      <T variante="pequeno">A denúncia é anônima: a outra pessoa não fica sabendo quem denunciou.</T>

      <Cartao>
        <T variante="rotulo">Motivo</T>
        <View style={estilos.motivos} accessibilityRole="radiogroup">
          {MOTIVOS_DENUNCIA.map((m) => (
            <Chip key={m.valor} rotulo={m.rotulo} ativo={motivo === m.valor} aoTocar={() => setMotivo(m.valor)} testID={`motivo-${m.valor}`} />
          ))}
        </View>
        <Campo
          rotulo="Conte mais (opcional)"
          value={detalhe}
          onChangeText={setDetalhe}
          placeholder={conversa ? 'Ex.: pediu sinal por Pix antes de mostrar a máquina' : 'Ex.: as fotos são de outro anúncio'}
          multiline
          maxLength={MAX_DETALHE_DENUNCIA}
          style={estilos.detalhe}
          testID="detalhe-denuncia"
        />
        {conversa ? (
          <Interruptor
            rotulo={`Bloquear ${nome ?? 'esta pessoa'}`}
            descricao="Vocês param de trocar mensagens por aqui. Dá para desbloquear depois, na conversa."
            valor={bloquear}
            aoMudar={setBloquear}
            icone="cadeado"
            testID="bloquear-junto"
          />
        ) : null}
      </Cartao>

      {conversa ? null : (
        <Aviso tipo="info">Se você já pagou alguma coisa e desconfia de golpe, registre também um boletim de ocorrência na polícia.</Aviso>
      )}
      <Botao titulo="Mandar denúncia" icone="bandeira" desabilitado={!motivo} carregando={mandando} aoTocar={() => void mandar()} testID="mandar-denuncia" />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  motivos: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  detalhe: { minHeight: 96, textAlignVertical: 'top' },
});
