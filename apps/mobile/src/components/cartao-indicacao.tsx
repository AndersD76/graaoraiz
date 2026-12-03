import { useState } from 'react';
import { Linking, Platform, Share, StyleSheet, View } from 'react-native';

import { Ilustracao } from '@/components/icone';
import { Botao, Cartao, Linha, T } from '@/components/ui';
import { gravar, ler } from '@/lib/armazenamento';
import { SITE_URL } from '@/lib/config';

const CHAVE = 'graoraiz:indicacao-fechada';
const LINK = `${SITE_URL}/?utm_source=indicacao&utm_medium=app&utm_campaign=indique-um-vizinho`;
const MENSAGEM = `Uso o Grão Raiz para ver a hora certa de pulverizar, a chuva e o risco de geada na lavoura. É grátis: ${LINK}`;

/**
 * Depois do primeiro valor (talhão com previsão na tela Hoje): indicar a um vizinho e dar a opinião sobre o app.
 * Sem prêmio (o app é grátis). Some com "Agora não" e não volta neste aparelho.
 */
export function CartaoIndicacao() {
  const [fechado, setFechado] = useState(() => ler<boolean>(CHAVE) === true);
  if (fechado) return null;

  const fechar = () => {
    gravar(CHAVE, true);
    setFechado(true);
  };

  const indicar = async () => {
    try {
      // No celular abre a folha de compartilhar; no navegador sem compartilhamento, vai pelo WhatsApp.
      if (Platform.OS !== 'web' || (typeof navigator !== 'undefined' && 'share' in navigator)) {
        await Share.share({ message: MENSAGEM });
        return;
      }
    } catch {
      // cancelado ou sem suporte: cai no link abaixo
    }
    void Linking.openURL(`https://wa.me/?text=${encodeURIComponent(MENSAGEM)}`);
  };

  return (
    <Cartao tom="marca" testID="cartao-indicacao">
      <Linha style={estilos.topo}>
        <Ilustracao nome="man_farmer" tamanho={48} />
        <View style={estilos.flex}>
          <T variante="forte">Está ajudando na lavoura?</T>
          <T variante="pequeno">Indique a um vizinho: o app é grátis para ele também. E conte o que achou, para melhorarmos.</T>
        </View>
      </Linha>
      <Botao titulo="Indicar a um vizinho" icone="compartilhar" aoTocar={() => void indicar()} testID="indicar-vizinho" />
      <Linha>
        <Botao titulo="Dar minha opinião" tipo="texto" compacto aoTocar={() => void Linking.openURL(`${SITE_URL}/avaliar?origem=app-hoje`)} testID="dar-opiniao" />
        <Botao titulo="Agora não" tipo="texto" compacto aoTocar={fechar} testID="fechar-indicacao" />
      </Linha>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  topo: { alignItems: 'center', flexWrap: 'nowrap' },
  flex: { flex: 1 },
});
