/**
 * Tarefas do dono que aparecem no painel de crescimento (e no Prospecta): no máximo 3 abertas, cada uma com
 * menos de 10 minutos e o passo a passo de clique. O estado (aberta, feita, adiada) fica em app.tarefa_dono.
 * Tarefa nova ganha chave nova (com o mês), para não herdar o "feita" de outra.
 */
export interface TarefaDono {
  chave: string;
  titulo: string;
  porque: string;
  minutos: number;
  passos: string[];
}

export const TAREFAS: TarefaDono[] = [
  {
    chave: 'gsc-reler-paginas-2026-12',
    titulo: 'Pedir ao Google para reler as 3 páginas reescritas',
    porque:
      'As páginas de precipitação acumulada (797 aparições no Google, nenhum clique), 1 mm de chuva e dessecação ganharam título com a busca real. Pedindo, o Google mostra o título novo mais cedo.',
    minutos: 5,
    passos: [
      'Abra search.google.com/search-console e escolha a propriedade appgraoraiz.com.br.',
      'Na barra do topo ("Inspecionar qualquer URL"), cole https://www.appgraoraiz.com.br/glossario/chuva-acumulada e tecle Enter.',
      'Quando terminar de carregar, clique em "Solicitar indexação" e espere a mensagem "Indexação solicitada".',
      'Repita com https://www.appgraoraiz.com.br/glossario/milimetro-de-chuva e com https://www.appgraoraiz.com.br/glossario/dessecacao.',
      'Volte aqui e clique em "Feita".',
    ],
  },
  {
    chave: 'parcerias-5-mensagens-2026-12',
    titulo: 'Mandar 5 mensagens de parceria',
    porque: 'Um link de associação, cooperativa ou site do agro traz visita e ajuda no Google. As mensagens estão prontas logo abaixo, em "Parcerias a contatar".',
    minutos: 10,
    passos: [
      'Desça até "Parcerias a contatar" neste painel.',
      'Nas 5 primeiras linhas, copie a mensagem e mande pelo contato indicado (e-mail ou formulário do site).',
      'Depois de mandar cada uma, clique em "Contatado" na mesma linha.',
      'Volte aqui e clique em "Feita".',
    ],
  },
];
