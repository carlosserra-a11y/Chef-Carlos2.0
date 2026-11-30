// Carrinho de ceias: reducer imutável + sanitização do que vem do localStorage.
import type { CeiaId, ItemCarrinho } from '../types.ts';

export const MAX_EXTRA = 10;
/** Teto para o carrinho lido do localStorage (dado externo): evita travar a página com lixo gigante. */
export const MAX_ITENS_SALVOS = 50;
const MAX_TAMANHO_UID = 64;

export type AcaoCarrinho =
  | { tipo: 'adicionar'; itens: readonly ItemCarrinho[] }
  | { tipo: 'remover'; uid: string }
  | { tipo: 'definirExtra'; uid: string; extraId: string; quantidade: number }
  | { tipo: 'incluirExtras'; item: ItemCarrinho }
  | { tipo: 'limpar' };

const limitarExtra = (q: number): number =>
  Number.isFinite(q) ? Math.min(MAX_EXTRA, Math.max(0, Math.round(q))) : 0;

/** Novo objeto de extras com a quantidade ajustada (0 remove a chave). */
export function comExtra(extras: Readonly<Record<string, number>>, id: string, qtd: number): Record<string, number> {
  const { [id]: _anterior, ...resto } = extras;
  const q = limitarExtra(qtd);
  return q > 0 ? { ...resto, [id]: q } : resto;
}

/** A ceia do pedido que recebe os adicionais marcados: a igual mais recente. */
const ceiaQueRecebe = (estado: readonly ItemCarrinho[], ceiaId: CeiaId): ItemCarrinho | undefined =>
  [...estado].reverse().find((i) => i.ceiaId === ceiaId);

/** Porções que não cabem no limite por adicional ao incluir: continuam marcadas, para nada sumir. */
export function sobraAoIncluir(estado: readonly ItemCarrinho[], novo: ItemCarrinho): Record<string, number> {
  const atuais = ceiaQueRecebe(estado, novo.ceiaId)?.extras ?? {};
  return Object.entries(novo.extras).reduce<Record<string, number>>(
    (sobra, [id, q]) => comExtra(sobra, id, (atuais[id] ?? 0) + q - MAX_EXTRA),
    {},
  );
}

/** Soma os adicionais marcados na ceia igual do pedido; sem ceia igual, ela entra como nova. */
function incluirExtras(estado: readonly ItemCarrinho[], novo: ItemCarrinho): ItemCarrinho[] {
  const alvo = ceiaQueRecebe(estado, novo.ceiaId);
  if (!alvo) return [...estado, { ...novo, extras: { ...novo.extras } }];
  const extras = Object.entries(novo.extras).reduce<Record<string, number>>(
    (soma, [id, q]) => comExtra(soma, id, (soma[id] ?? 0) + q),
    { ...alvo.extras },
  );
  return estado.map((i) => (i.uid === alvo.uid ? { ...i, extras } : i));
}

export function carrinhoReducer(estado: readonly ItemCarrinho[], acao: AcaoCarrinho): ItemCarrinho[] {
  switch (acao.tipo) {
    case 'adicionar':
      return [...estado, ...acao.itens.map((i) => ({ ...i, extras: { ...i.extras } }))];
    case 'remover':
      return estado.filter((i) => i.uid !== acao.uid);
    case 'definirExtra':
      return estado.map((i) => (i.uid === acao.uid ? { ...i, extras: comExtra(i.extras, acao.extraId, acao.quantidade) } : i));
    case 'incluirExtras':
      return incluirExtras(estado, acao.item);
    case 'limpar':
      return [];
  }
}

/** Adicionais marcados no painel de cada ceia que ainda não entraram no pedido. */
export type Selecoes = Partial<Record<CeiaId, Readonly<Record<string, number>>>>;

export function selecoesPendentes(selecoes: Selecoes): ItemCarrinho[] {
  return (Object.entries(selecoes) as [CeiaId, Readonly<Record<string, number>> | undefined][]).flatMap(([ceiaId, extras]) =>
    extras && Object.keys(extras).length > 0 ? [{ uid: `selecao-${ceiaId}`, ceiaId, extras }] : [],
  );
}

export interface IdsValidos {
  ceias: readonly string[];
  extras: readonly string[];
}

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Aceita só itens com ids conhecidos e uid único: o localStorage é dado externo e não confiável. */
export function sanitizarCarrinho(bruto: unknown, ids: IdsValidos): ItemCarrinho[] {
  if (!Array.isArray(bruto)) return [];
  const vistos = new Set<string>();
  return bruto.slice(0, MAX_ITENS_SALVOS * 2).flatMap((item): ItemCarrinho[] => {
    if (vistos.size >= MAX_ITENS_SALVOS || !ehObjeto(item) || typeof item.uid !== 'string') return [];
    if (item.uid.length > MAX_TAMANHO_UID || vistos.has(item.uid)) return [];
    if (typeof item.ceiaId !== 'string' || !ids.ceias.includes(item.ceiaId)) return [];
    vistos.add(item.uid);
    const extrasBrutos = ehObjeto(item.extras) ? item.extras : {};
    const extras = Object.entries(extrasBrutos).reduce<Record<string, number>>(
      (acc, [id, q]) => (ids.extras.includes(id) && typeof q === 'number' ? comExtra(acc, id, q) : acc),
      {},
    );
    return [{ uid: item.uid, ceiaId: item.ceiaId as CeiaId, extras }];
  });
}
