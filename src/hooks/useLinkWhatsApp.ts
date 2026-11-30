import { createContext, useContext, type MouseEvent } from 'react';
import { CATALOGO, WHATSAPP_NUMERO } from '../data/menuData.ts';
import { linkContato } from '../lib/pedido.ts';
import type { CeiaId, ItemCarrinho } from '../types.ts';

/** O que o cliente escolheu até agora: o carrinho e os adicionais marcados que ainda não entraram nele. */
export interface EscolhaAtual {
  carrinho: readonly ItemCarrinho[];
  marcados: readonly ItemCarrinho[];
}

export const EscolhaContext = createContext<EscolhaAtual>({ carrinho: [], marcados: [] });

/**
 * Atributos de todo link de contato para o WhatsApp. O endereço acompanha a escolha do cliente e é
 * remontado no toque, para a mensagem nunca sair com um texto antigo.
 */
export function useLinkWhatsApp(saudacao?: string, ceiaEmVista?: CeiaId) {
  const { carrinho, marcados } = useContext(EscolhaContext);
  const montar = () => linkContato({ numero: WHATSAPP_NUMERO, catalogo: CATALOGO, carrinho, marcados, saudacao, ceiaEmVista });
  return {
    href: montar(),
    target: '_blank',
    rel: 'noopener noreferrer',
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      e.currentTarget.href = montar();
    },
  };
}
