// Pedido: resumo do carrinho, validação do formulário e mensagem para o WhatsApp.
import type { Ceia, CeiaId, Extra, ItemCarrinho } from '../types.ts';
import { formatarBRL } from './formato.ts';

export interface LinhaExtra {
  nome: string;
  nomeCurto?: string;
  porcao: string;
  quantidade: number;
  preco?: number;
}

export interface LinhaCeia {
  uid: string;
  nome: string;
  pessoas: string;
  preco: number;
  extras: LinhaExtra[];
}

export interface ResumoPedido {
  ceias: LinhaCeia[];
  total: number;
  temValorACombinar: boolean;
}

export interface Catalogo {
  ceias: readonly Ceia[];
  extras: readonly Extra[];
}

const centavos = (v: number): number => Math.round(v * 100) / 100;

export function resumirPedido(itens: readonly ItemCarrinho[], catalogo: Catalogo): ResumoPedido {
  const ceias = itens.flatMap((item): LinhaCeia[] => {
    const ceia = catalogo.ceias.find((c) => c.id === item.ceiaId);
    if (!ceia) return [];
    const extras = Object.entries(item.extras).flatMap(([id, quantidade]): LinhaExtra[] => {
      const extra = catalogo.extras.find((e) => e.id === id);
      return extra ? [{ nome: extra.nome, nomeCurto: extra.nomeCurto, porcao: extra.porcao, quantidade, preco: extra.preco }] : [];
    });
    return [{ uid: item.uid, nome: ceia.nome, pessoas: ceia.pessoas, preco: ceia.preco, extras }];
  });
  const total = centavos(
    ceias.reduce((soma, c) => soma + c.preco + c.extras.reduce((s, e) => s + (e.preco ?? 0) * e.quantidade, 0), 0),
  );
  const temValorACombinar = ceias.some((c) => c.extras.some((e) => e.preco === undefined));
  return { ceias, total, temValorACombinar };
}

/** Soma dos adicionais com preço (os sem preço ficam a combinar). */
export function valorExtras(extras: Readonly<Record<string, number>>, catalogo: readonly Extra[]): number {
  return centavos(
    Object.entries(extras).reduce((soma, [id, quantidade]) => soma + (catalogo.find((e) => e.id === id)?.preco ?? 0) * quantidade, 0),
  );
}

/** Quantas pessoas as ceias do pedido servem somadas (até 4, 8 ou 12, conforme a ceia). */
export function capacidadePedido(itens: readonly ItemCarrinho[], ceias: readonly Ceia[]): number {
  return itens.reduce((soma, item) => soma + (ceias.find((c) => c.id === item.ceiaId)?.maxPessoas ?? 0), 0);
}

export interface DadosCliente {
  nome: string;
  endereco: string;
  observacoes: string;
}

export type ErrosCliente = Partial<Record<keyof DadosCliente, string>>;

// Controles e caracteres de formatação invisíveis (\p{Cc}, \p{Cf}: marcas de direção de texto, que podem
// inverter o que o Chef lê, espaços de largura zero, caracteres de tag...) e "preenchedores" que parecem
// espaço em branco. O U+200D (junção que forma emojis como o de chef) continua permitido.
const INVISIVEIS = /(?!\u200D)[\p{Cc}\p{Cf}\u034F\u115F\u1160\u2800\u3164\uFFA0]/gu;
// Marcas de formatação do WhatsApp: sem elas o cliente não imita os rótulos em negrito da comanda.
const FORMATACAO_WHATSAPP = /[*_~`]/g;
const TEM_LETRA = /\p{L}/u;
const TEM_LETRA_OU_NUMERO = /[\p{L}\p{N}]/u;

/**
 * Metade de um emoji (surrogate solto, ex.: emoji cortado pelo limite do campo) quebraria o
 * encodeURIComponent do link do WhatsApp: mantém os pares válidos e descarta os soltos.
 */
function semSurrogateSolto(texto: string): string {
  let saida = '';
  for (const c of texto) {
    const unidade = c.charCodeAt(0);
    if (c.length === 1 && unidade >= 0xd800 && unidade <= 0xdfff) continue;
    saida += c;
  }
  return saida;
}

/**
 * Texto digitado pelo cliente vira uma linha simples, para não forjar linhas da comanda
 * (ex.: um nome com quebra de linha e "*Total:* R$ 1,00").
 */
export function textoSeguro(texto: string): string {
  return semSurrogateSolto(texto)
    .replace(/\s+/g, ' ')
    .replace(INVISIVEIS, '')
    .replace(FORMATACAO_WHATSAPP, '')
    .replace(/ {2,}/g, ' ')
    .trim();
}

/** A entrega é em data fixa (24/12), então o cliente só informa nome, endereço e observações. */
export function validarCliente(dados: DadosCliente): ErrosCliente {
  const erros: ErrosCliente = {};
  const nome = textoSeguro(dados.nome);
  if (nome.length < 2 || nome.length > 80 || !TEM_LETRA.test(nome)) erros.nome = 'Informe seu nome (2 a 80 caracteres).';
  const endereco = textoSeguro(dados.endereco);
  if (endereco.length < 5 || endereco.length > 200 || !TEM_LETRA_OU_NUMERO.test(endereco)) {
    erros.endereco = 'Informe o endereço de entrega.';
  }
  if (dados.observacoes.length > 500) erros.observacoes = 'Use até 500 caracteres.';
  return erros;
}

/** Datas no formato aaaa-mm-dd: pedidos aceitos até o fim do dia do prazo. */
export function pedidosAbertos(hojeIso: string, prazoIso: string): boolean {
  return hojeIso <= prazoIso;
}

export interface CondicoesPedido {
  /** Texto fixo da entrega (ex.: "24/12, a partir das 12h, com rastreio de entrega"). */
  entrega: string;
  /** Brinde que acompanha todo pedido (ex.: "Bolsa térmica Chef Carlos Jr"). */
  brinde: string;
  /** Formas de pagamento aceitas (ex.: "PIX, débito ou crédito"). */
  pagamento: string;
}

export interface DivisaoPagamento {
  noPedido: number;
  naEntrega: number;
}

/** 50% na hora do pedido e 50% na entrega; um centavo ímpar fica na parte do pedido. */
export function dividirPagamento(total: number): DivisaoPagamento {
  const totalCentavos = Math.round(total * 100);
  const noPedidoCentavos = Math.ceil(totalCentavos / 2);
  return { noPedido: noPedidoCentavos / 100, naEntrega: (totalCentavos - noPedidoCentavos) / 100 };
}

/** Dados do formulário: só o envio pelo carrinho tem; os botões de contato mandam apenas a escolha. */
export interface DadosPedido {
  cliente: DadosCliente;
  condicoes: CondicoesPedido;
  /** Número sequencial da pessoa (1, 2, 3…), que o Chef usa para identificar o pedido. */
  numeroCliente: number | null;
}

export interface OpcoesMensagem {
  /** Adicionais marcados na tela mas ainda fora do pedido: vão à parte, sem entrar no total. */
  foraDoPedido?: readonly ItemCarrinho[];
  pedido?: DadosPedido;
  /** Ceia do botão "Tirar dúvidas" quando ela não aparece em nenhum outro ponto da mensagem. */
  duvidaSobre?: CeiaId;
}

/** Tamanho dos rótulos; os menores só são usados quando o link passaria de LIMITE_LINK. Nenhum omite itens. */
export type Rotulos = 'completos' | 'curtos' | 'agrupados';
const ROTULOS: readonly Rotulos[] = ['completos', 'curtos', 'agrupados'];

/** Teto do link: o WhatsApp aceitou 16 mil caracteres nos testes; a folga cobre navegadores de outros apps. */
export const LIMITE_LINK = 8000;

const PERGUNTA_FINAL = 'Poderia me passar as datas disponíveis?';

// Espaço comum no lugar do espaço inseparável do Intl: a mensagem fica mais curta e fácil de copiar.
const reais = (valor: number): string => formatarBRL(valor).replace(/ /g, ' ');

const valorExtra = (e: LinhaExtra): string => (e.preco === undefined ? 'valor a combinar' : reais(e.preco * e.quantidade));

const extraNaLinha = (e: LinhaExtra, rotulos: Rotulos): string => {
  const nome = rotulos === 'completos' ? `${e.nome} (${e.porcao})` : (e.nomeCurto ?? e.nome);
  return `${nome} x${e.quantidade} – ${valorExtra(e)}`;
};

const blocoCeia = (c: LinhaCeia, rotulos: Rotulos): string[] => [
  `🎄 Ceia: ${c.nome}${rotulos === 'completos' ? ` (${c.pessoas})` : ''} – ${reais(c.preco)}`,
  '➕ Adicionais:',
  ...(c.extras.length > 0 ? c.extras.map((e) => `• ${extraNaLinha(e, rotulos)}`) : ['Sem adicionais']),
];

const emUmaLinha = (c: LinhaCeia, rotulos: Rotulos): string =>
  c.extras.length > 0 ? c.extras.map((e) => extraNaLinha(e, rotulos)).join('; ') : 'Sem adicionais';

/** Ceias iguais (mesmo tamanho e mesmos adicionais) viram uma linha com a quantidade. */
function ceiasAgrupadas(ceias: readonly LinhaCeia[]): string[] {
  const grupos = ceias.reduce((mapa, c) => {
    const descricao = `${c.nome} (${reais(c.preco)}) | ${emUmaLinha(c, 'agrupados')}`;
    return mapa.set(descricao, (mapa.get(descricao) ?? 0) + 1);
  }, new Map<string, number>());
  return ['🎄 Ceias (adicionais de cada uma):', ...[...grupos].map(([descricao, qtd]) => `• ${qtd}x ${descricao}`)];
}

function blocoPedido({ cliente, condicoes, numeroCliente }: DadosPedido, total: number): string[] {
  const rotuloCliente = numeroCliente ? `*Cliente nº ${numeroCliente}:*` : '*Cliente:*';
  const pagamento = dividirPagamento(total);
  const observacoes = textoSeguro(cliente.observacoes);
  return [
    `*Pagamento:* ${condicoes.pagamento}`,
    `• 50% na hora do pedido: ${reais(pagamento.noPedido)}`,
    `• 50% na entrega: ${reais(pagamento.naEntrega)}`,
    '',
    `${rotuloCliente} ${textoSeguro(cliente.nome)}`,
    `*Endereço:* ${textoSeguro(cliente.endereco)}`,
    `*Entrega:* ${condicoes.entrega}`,
    `*Brinde:* ${condicoes.brinde}`,
    ...(observacoes ? [`*Observações:* ${observacoes}`] : []),
    '',
  ];
}

/**
 * Única mensagem do site para o WhatsApp: ceias, quantas pessoas, todos os adicionais com quantidade e
 * valor, total e o pedido de datas. Devolve null sem ceia no carrinho, para nunca sair mensagem incompleta.
 */
export function montarMensagemWhatsApp(
  carrinho: readonly ItemCarrinho[],
  catalogo: Catalogo,
  { foraDoPedido = [], pedido, duvidaSobre }: OpcoesMensagem = {},
  rotulos: Rotulos = 'completos',
): string | null {
  const resumo = resumirPedido(carrinho, catalogo);
  if (resumo.ceias.length === 0) return null;
  const fora = resumirPedido(foraDoPedido, catalogo).ceias;
  const duvida = catalogo.ceias.find((c) => c.id === duvidaSobre);
  return [
    'Olá, Chef Carlos! Tenho interesse na Ceia de Natal.',
    ...(rotulos === 'agrupados' ? ceiasAgrupadas(resumo.ceias) : resumo.ceias.flatMap((c) => blocoCeia(c, rotulos))),
    `💰 Total: ${reais(resumo.total)}`,
    ...(resumo.temValorACombinar ? ['_Extras sem preço na tabela: valores a combinar por aqui._'] : []),
    ...(pedido ? blocoPedido(pedido, resumo.total) : []),
    ...(fora.length > 0
      ? ['📝 Também marquei no site (fora do total):', ...fora.map((c) => `• ${c.nome}: ${emUmaLinha(c, rotulos)}`)]
      : []),
    ...(duvida ? [`❓ Também quero saber sobre: ${duvida.nome}`] : []),
    PERGUNTA_FINAL,
  ].join('\n');
}

/**
 * api.whatsapp.com em vez de wa.me: o redirecionamento do wa.me troca os emojis (🎄 ➕ 💰) por "�".
 * É o mesmo serviço oficial, com o número no formato 55 + DDD + número, só dígitos.
 */
export function linkWhatsApp(numero: string, texto?: string): string {
  const base = `https://api.whatsapp.com/send?phone=${numero.replace(/\D/g, '')}`;
  return texto ? `${base}&text=${encodeURIComponent(texto)}` : base;
}

export interface LinkPedido {
  link: string;
  mensagem: string;
}

/** Monta o link com a mensagem mais detalhada que cabe no limite; null se não houver ceia. */
export function linkPedidoWhatsApp(
  numero: string,
  carrinho: readonly ItemCarrinho[],
  catalogo: Catalogo,
  opcoes: OpcoesMensagem = {},
): LinkPedido | null {
  let escolhido: LinkPedido | null = null;
  for (const rotulos of ROTULOS) {
    const mensagem = montarMensagemWhatsApp(carrinho, catalogo, opcoes, rotulos);
    if (mensagem === null) return null;
    escolhido = { mensagem, link: linkWhatsApp(numero, mensagem) };
    if (escolhido.link.length <= LIMITE_LINK) break;
  }
  return escolhido;
}

/**
 * O que um botão de contato deve mandar: o carrinho montado; sem carrinho, a ceia na tela (quando o botão
 * é o dela) ou a primeira com adicionais marcados. Null = o cliente ainda não escolheu nada.
 */
function selecaoContato(
  carrinho: readonly ItemCarrinho[],
  marcados: readonly ItemCarrinho[],
  ceiaEmVista?: CeiaId,
): { itens: readonly ItemCarrinho[]; foraDoPedido: readonly ItemCarrinho[]; duvidaSobre?: CeiaId } | null {
  if (carrinho.length > 0) {
    const jaCitada = [...carrinho, ...marcados].some((i) => i.ceiaId === ceiaEmVista);
    return { itens: carrinho, foraDoPedido: marcados, duvidaSobre: jaCitada ? undefined : ceiaEmVista };
  }
  const principal: ItemCarrinho | undefined = ceiaEmVista
    ? (marcados.find((m) => m.ceiaId === ceiaEmVista) ?? { uid: 'ceia-na-tela', ceiaId: ceiaEmVista, extras: {} })
    : marcados[0];
  return principal ? { itens: [principal], foraDoPedido: marcados.filter((m) => m !== principal) } : null;
}

export function mensagemContato(
  carrinho: readonly ItemCarrinho[],
  marcados: readonly ItemCarrinho[],
  catalogo: Catalogo,
  ceiaEmVista?: CeiaId,
): string | null {
  const selecao = selecaoContato(carrinho, marcados, ceiaEmVista);
  return selecao && montarMensagemWhatsApp(selecao.itens, catalogo, selecao);
}

export interface OpcoesContato {
  numero: string;
  carrinho: readonly ItemCarrinho[];
  marcados: readonly ItemCarrinho[];
  catalogo: Catalogo;
  /** Texto do botão quando o cliente ainda não escolheu nada. */
  saudacao?: string;
  ceiaEmVista?: CeiaId;
}

/** Link dos botões de contato: leva a escolha atual do cliente; sem escolha, só a saudação do botão. */
export function linkContato({ numero, carrinho, marcados, catalogo, saudacao, ceiaEmVista }: OpcoesContato): string {
  const selecao = selecaoContato(carrinho, marcados, ceiaEmVista);
  const pedido = selecao && linkPedidoWhatsApp(numero, selecao.itens, catalogo, selecao);
  return pedido ? pedido.link : linkWhatsApp(numero, saudacao);
}
