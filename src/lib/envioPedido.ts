// Leva o cliente ao WhatsApp com o pedido, numerando quem é novo.
// A própria página vai ao WhatsApp (sem janela nova): navegadores do Instagram, do Facebook e bloqueadores
// de pop-up descartam window.open sem avisar, e o pedido se perdia.

export interface PedidoPronto {
  link: string;
}

export interface OpcoesEnvio<P extends PedidoPronto> {
  /** Número já salvo deste cliente, ou null se ele ainda não tem. */
  numeroSalvo: number | null;
  obterNumero: () => Promise<number | null>;
  /** Lê o carrinho no momento do envio; null quando não há ceia para pedir. */
  montarPedido: (numeroCliente: number | null) => P | null;
  irPara: (url: string) => void;
}

export type ResultadoEnvio<P> = { enviado: true; numero: number | null; pedido: P } | { enviado: false };

/** Com número salvo tudo acontece ainda dentro do toque do cliente; sem ele, espera o contador. */
export async function enviarPedidoWhatsApp<P extends PedidoPronto>({
  numeroSalvo,
  obterNumero,
  montarPedido,
  irPara,
}: OpcoesEnvio<P>): Promise<ResultadoEnvio<P>> {
  let numero = numeroSalvo;
  if (numero === null) {
    try {
      numero = await obterNumero();
    } catch {
      numero = null; // sem número o pedido segue do mesmo jeito
    }
  }
  const pedido = montarPedido(numero);
  if (!pedido) return { enviado: false };
  irPara(pedido.link);
  return { enviado: true, numero, pedido };
}
