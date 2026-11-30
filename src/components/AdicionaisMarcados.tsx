import { useContext } from 'react';
import { CATALOGO } from '../data/menuData.ts';
import { EscolhaContext } from '../hooks/useLinkWhatsApp.ts';
import { MAX_EXTRA, sobraAoIncluir } from '../lib/carrinho.ts';
import { resumirPedido } from '../lib/pedido.ts';
import type { ItemCarrinho } from '../types.ts';

type Props = {
  marcados: readonly ItemCarrinho[];
  onIncluir: (item: ItemCarrinho) => void;
};

/** Avisa, no carrinho, sobre adicionais marcados no cardápio que ainda não entraram no pedido. */
export function AdicionaisMarcados({ marcados, onIncluir }: Props) {
  const { carrinho } = useContext(EscolhaContext);
  if (marcados.length === 0) return null;
  return (
    <section aria-labelledby="titulo-marcados" className="rounded-2xl border-2 border-ouro bg-white p-4 text-left">
      <h3 id="titulo-marcados" className="text-sm font-semibold text-tinta">
        Adicionais marcados que ainda não entraram no pedido
      </h3>
      <ul className="mt-3 space-y-3">
        {marcados.map((item) => {
          const [linha] = resumirPedido([item], CATALOGO).ceias;
          if (!linha) return null;
          // Sem essa ceia no pedido, o botão acrescenta a ceia inteira: o rótulo precisa dizer isso.
          const jaNoPedido = carrinho.some((i) => i.ceiaId === item.ceiaId);
          const sobra = sobraAoIncluir(carrinho, item);
          const cabe = Object.entries(item.extras).some(([id, q]) => q > (sobra[id] ?? 0));
          return (
            <li key={item.ceiaId} className="text-sm">
              <p className="font-medium text-grafite">{linha.nome}</p>
              <p className="text-xs text-pedra">{linha.extras.map((e) => `${e.quantidade}x ${e.nome}`).join(', ')}</p>
              <button
                type="button"
                onClick={() => onIncluir(item)}
                disabled={!cabe}
                className="mt-2 rounded-full bg-ouro px-5 py-2 text-xs font-bold text-tinta transition hover:bg-[#c7a46c] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {jaNoPedido ? 'Incluir no pedido' : 'Incluir ceia e adicionais'}
                <span className="sr-only"> ({linha.nome})</span>
              </button>
              {Object.keys(sobra).length > 0 && (
                <p className="mt-1 text-xs text-pedra">Limite de {MAX_EXTRA} porções de cada adicional por ceia: o que passar continua marcado.</p>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-pedra">Se não incluir, eles vão na mensagem como “fora do total”.</p>
    </section>
  );
}
