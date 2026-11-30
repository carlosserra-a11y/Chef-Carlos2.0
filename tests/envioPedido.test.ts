import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enviarPedidoWhatsApp } from '../src/lib/envioPedido.ts';

const montar = (numero: number | null) => ({ link: `https://exemplo/?cliente=${numero ?? 'sem'}` });

test('cliente com número salvo: vai ao WhatsApp ainda dentro do clique, sem consultar o contador', async () => {
  const destinos: string[] = [];
  let consultas = 0;
  const envio = enviarPedidoWhatsApp({
    numeroSalvo: 5,
    obterNumero: async () => {
      consultas += 1;
      return 9;
    },
    montarPedido: montar,
    irPara: (url) => destinos.push(url),
  });
  // Antes de qualquer espera: o navegador ainda considera que é o toque do cliente.
  assert.deepEqual(destinos, [montar(5).link]);
  assert.deepEqual(await envio, { enviado: true, numero: 5, pedido: montar(5) });
  assert.equal(consultas, 0);
});

test('cliente novo: espera o número e leva a própria página ao WhatsApp (não depende de pop-up)', async () => {
  const eventos: string[] = [];
  const resultado = await enviarPedidoWhatsApp({
    numeroSalvo: null,
    obterNumero: async () => {
      eventos.push('numero');
      return 7;
    },
    montarPedido: montar,
    irPara: (url) => eventos.push(`ir:${url}`),
  });
  assert.deepEqual(eventos, ['numero', `ir:${montar(7).link}`]);
  assert.deepEqual(resultado, { enviado: true, numero: 7, pedido: montar(7) });
});

test('sem número (contador fora do ar ou erro): o pedido segue sem número', async () => {
  for (const obterNumero of [async () => null, async () => Promise.reject(new Error('falhou'))]) {
    const destinos: string[] = [];
    const resultado = await enviarPedidoWhatsApp({ numeroSalvo: null, obterNumero, montarPedido: montar, irPara: (url) => destinos.push(url) });
    assert.equal(resultado.enviado, true);
    assert.deepEqual(destinos, [montar(null).link]);
  }
});

test('pedido sem ceia: não abre o WhatsApp', async () => {
  const resultado = await enviarPedidoWhatsApp({
    numeroSalvo: 3,
    obterNumero: async () => 3,
    montarPedido: () => null,
    irPara: () => assert.fail('não deve enviar mensagem incompleta'),
  });
  assert.deepEqual(resultado, { enviado: false });
});

test('erro ao montar o pedido é repassado e nada é aberto', async () => {
  await assert.rejects(
    enviarPedidoWhatsApp({
      numeroSalvo: null,
      obterNumero: async () => 8,
      montarPedido: () => {
        throw new URIError('URI malformed');
      },
      irPara: () => assert.fail('não deve sair da página'),
    }),
    URIError,
  );
});
