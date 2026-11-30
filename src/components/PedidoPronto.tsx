import { CheckCircle2, Copy } from 'lucide-react';
import { useState } from 'react';
import { WhatsAppIcon } from './ui/BrandIcons.tsx';

type Props = {
  link: string;
  mensagem: string;
  numeroCliente: number | null;
  /** O cliente confirma que enviou: só então o pedido sai do carrinho. */
  onConcluir: () => void;
  onAlterar: () => void;
};

/**
 * Tela depois do envio. O carrinho continua guardado porque o site não tem como saber se o WhatsApp abriu:
 * o cliente pode abrir de novo ou copiar a mensagem sem montar tudo outra vez.
 */
export function PedidoPronto({ link, mensagem, numeroCliente, onConcluir, onAlterar }: Props) {
  const [copia, setCopia] = useState<'copiada' | 'manual' | null>(null);

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(mensagem);
      setCopia('copiada');
    } catch {
      setCopia('manual'); // navegador sem acesso à área de transferência: mostra o texto para copiar à mão
    }
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <div role="status" className="flex flex-col items-center gap-4">
        <CheckCircle2 className="size-12 text-oliva" aria-hidden="true" />
        <p className="font-display text-3xl font-semibold text-tinta">Pedido pronto!</p>
        {numeroCliente !== null && (
          <p className="rounded-2xl border border-ouro/50 bg-white px-5 py-3 text-sm text-grafite">
            Seu número de cliente: <strong className="font-display text-2xl text-ouro-escuro">nº {numeroCliente}</strong>
          </p>
        )}
        <p className="text-sm text-pedra">
          Toque em enviar no WhatsApp: o pedido só chega ao Chef depois disso. O WhatsApp não abriu? Use o botão abaixo ou
          copie a mensagem.
        </p>
      </div>
      <a
        href={link}
        rel="noopener noreferrer"
        className="flex w-full items-center justify-center gap-2 rounded-full bg-whatsapp px-6 py-4 text-sm font-bold text-white transition hover:brightness-110"
      >
        <WhatsAppIcon className="size-5" /> Abrir o WhatsApp
      </a>
      <button
        type="button"
        onClick={copiar}
        className="flex w-full items-center justify-center gap-2 rounded-full border border-linho bg-white px-6 py-3 text-sm font-semibold text-tinta transition hover:border-ouro-escuro"
      >
        <Copy className="size-4" aria-hidden="true" /> {copia === 'copiada' ? 'Mensagem copiada' : 'Copiar mensagem'}
      </button>
      {copia === 'manual' && (
        <textarea
          readOnly
          value={mensagem}
          rows={8}
          aria-label="Mensagem do pedido para copiar"
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-xl border border-linho bg-white px-4 py-3 text-left text-xs text-tinta"
        />
      )}
      <button type="button" onClick={onConcluir} className="mt-2 rounded-full bg-tinta px-6 py-3 text-sm font-semibold text-carrara">
        Já enviei, esvaziar pedido
      </button>
      <button type="button" onClick={onAlterar} className="text-xs font-semibold text-pedra underline-offset-4 hover:text-tinta hover:underline">
        Alterar o pedido
      </button>
    </div>
  );
}
