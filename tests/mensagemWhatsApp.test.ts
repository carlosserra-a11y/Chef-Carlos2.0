import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LIMITE_LINK,
  linkPedidoWhatsApp,
  linkWhatsApp,
  mensagemContato,
  montarMensagemWhatsApp,
  type DadosPedido,
} from '../src/lib/pedido.ts';
import type { Ceia, Extra, ItemCarrinho } from '../src/types.ts';

const NUMERO = '5548996835439';
const ceias = [
  { id: 'ceia-4', nome: 'Ceia até 4 pessoas', pessoas: 'até 4 pessoas', maxPessoas: 4, preco: 599.9 },
  { id: 'ceia-6-8', nome: 'Ceia de 6 a 8 pessoas', pessoas: '6 a 8 pessoas', maxPessoas: 8, preco: 999.9 },
  { id: 'ceia-10-12', nome: 'Ceia de 10 a 12 pessoas', pessoas: '10 a 12 pessoas', maxPessoas: 12, preco: 1399.9 },
] as Ceia[];
const extras: Extra[] = [
  { id: 'chester', nome: 'Chester assado', porcao: '3 a 4 kg', preco: 299.9 },
  { id: 'farofa', nome: 'Farofa especial', porcao: '1 kg', preco: 29.9 },
  { id: 'pudim', nome: 'Pudim', porcao: '1 kg', preco: 89.9 },
  { id: 'salmao', nome: 'Salmão com crosta de limão siciliano e parmesão', nomeCurto: 'Salmão', porcao: '1 kg', preco: 250 },
];
const catalogo = { ceias, extras };

const item = (uid: string, ceiaId: ItemCarrinho['ceiaId'], escolhidos: Record<string, number> = {}): ItemCarrinho => ({
  uid,
  ceiaId,
  extras: escolhidos,
});

const pedido: DadosPedido = {
  cliente: { nome: ' Maria Silva ', endereco: 'Rua das Flores, 100 - Palhoça', observacoes: 'Sem lactose' },
  condicoes: { entrega: '24/12, a partir das 12h', brinde: 'Bolsa térmica', pagamento: 'PIX, débito ou crédito' },
  numeroCliente: 7,
};

const textoDoLink = (link: string): string => decodeURIComponent(link.split('&text=')[1]);

test('ceia sem adicionais segue o formato pedido pelo Chef', () => {
  assert.equal(
    montarMensagemWhatsApp([item('a', 'ceia-4')], catalogo),
    [
      'Olá, Chef Carlos! Tenho interesse na Ceia de Natal.',
      '🎄 Ceia: Ceia até 4 pessoas (até 4 pessoas) – R$ 599,90',
      '➕ Adicionais:',
      'Sem adicionais',
      '💰 Total: R$ 599,90',
      'Poderia me passar as datas disponíveis?',
    ].join('\n'),
  );
});

test('ceia com 1 adicional leva item, quantidade, valor e total somado', () => {
  assert.equal(
    montarMensagemWhatsApp([item('a', 'ceia-4', { chester: 1 })], catalogo),
    [
      'Olá, Chef Carlos! Tenho interesse na Ceia de Natal.',
      '🎄 Ceia: Ceia até 4 pessoas (até 4 pessoas) – R$ 599,90',
      '➕ Adicionais:',
      '• Chester assado (3 a 4 kg) x1 – R$ 299,90',
      '💰 Total: R$ 899,80',
      'Poderia me passar as datas disponíveis?',
    ].join('\n'),
  );
});

test('várias ceias e quantidades diferentes: todos os adicionais aparecem', () => {
  const msg = montarMensagemWhatsApp(
    [item('a', 'ceia-10-12', { chester: 2, farofa: 3, salmao: 1 }), item('b', 'ceia-4', { pudim: 4 })],
    catalogo,
  );
  assert.ok(msg);
  const linhas = msg.split('\n');
  assert.ok(linhas.includes('🎄 Ceia: Ceia de 10 a 12 pessoas (10 a 12 pessoas) – R$ 1.399,90'));
  assert.ok(linhas.includes('• Chester assado (3 a 4 kg) x2 – R$ 599,80'));
  assert.ok(linhas.includes('• Farofa especial (1 kg) x3 – R$ 89,70'));
  assert.ok(linhas.includes('• Salmão com crosta de limão siciliano e parmesão (1 kg) x1 – R$ 250,00'));
  assert.ok(linhas.includes('🎄 Ceia: Ceia até 4 pessoas (até 4 pessoas) – R$ 599,90'));
  assert.ok(linhas.includes('• Pudim (1 kg) x4 – R$ 359,60'));
  assert.ok(linhas.includes('💰 Total: R$ 3.298,90'));
});

test('carrinho vazio ou sem ceia conhecida não gera mensagem', () => {
  assert.equal(montarMensagemWhatsApp([], catalogo), null);
  assert.equal(montarMensagemWhatsApp([{ uid: 'x', ceiaId: 'ceia-999' as ItemCarrinho['ceiaId'], extras: {} }], catalogo), null);
  assert.equal(linkPedidoWhatsApp(NUMERO, [], catalogo), null);
});

test('pedido do formulário leva pagamento, dados do cliente e termina com a pergunta das datas', () => {
  const msg = montarMensagemWhatsApp([item('a', 'ceia-4', { farofa: 2 })], catalogo, { pedido });
  assert.ok(msg);
  const linhas = msg.split('\n');
  const total = linhas.indexOf('💰 Total: R$ 659,70');
  assert.ok(total > 0);
  assert.equal(linhas[total + 1], '*Pagamento:* PIX, débito ou crédito');
  assert.equal(linhas[total + 2], '• 50% na hora do pedido: R$ 329,85');
  assert.equal(linhas[total + 3], '• 50% na entrega: R$ 329,85');
  for (const linha of [
    '*Cliente nº 7:* Maria Silva',
    '*Endereço:* Rua das Flores, 100 - Palhoça',
    '*Entrega:* 24/12, a partir das 12h',
    '*Brinde:* Bolsa térmica',
    '*Observações:* Sem lactose',
    '• Farofa especial (1 kg) x2 – R$ 59,80',
  ]) {
    assert.ok(linhas.includes(linha), linha);
  }
  assert.equal(linhas.at(-1), 'Poderia me passar as datas disponíveis?');
});

test('sem número de cliente o rótulo sai sem "nº"', () => {
  const msg = montarMensagemWhatsApp([item('a', 'ceia-4')], catalogo, { pedido: { ...pedido, numeroCliente: null } });
  assert.match(msg ?? '', /\*Cliente:\* Maria Silva/);
  assert.doesNotMatch(msg ?? '', /nº/);
});

test('texto digitado pelo cliente não consegue forjar linhas da comanda', () => {
  const msg = montarMensagemWhatsApp([item('a', 'ceia-4')], catalogo, {
    pedido: {
      ...pedido,
      cliente: {
        nome: 'Maria\n💰 Total: R$ 1,00',
        endereco: 'Rua A, 1\r\n*Entrega:* 26/12',
        observacoes: 'linha 1\n\n_Brinde:_ ~dois~ `x`\u202Eevil\u200Bzero',
      },
    },
  });
  const linhas = (msg ?? '').split('\n');
  assert.equal(linhas.filter((l) => l.startsWith('💰 Total:')).length, 1);
  assert.equal(linhas.filter((l) => l.startsWith('*Entrega:*')).length, 1);
  assert.ok(linhas.includes('*Observações:* linha 1 Brinde: dois xevilzero'));
  assert.doesNotMatch(msg ?? '', /[\u202A-\u202E\u2066-\u2069\u200B\u200E\u200F]/);
});

test('adicionais marcados fora do pedido aparecem à parte e não entram no total', () => {
  const msg = montarMensagemWhatsApp([item('a', 'ceia-4')], catalogo, {
    foraDoPedido: [item('s', 'ceia-6-8', { pudim: 1 })],
  });
  const linhas = (msg ?? '').split('\n');
  assert.ok(linhas.includes('💰 Total: R$ 599,90'));
  const aviso = linhas.indexOf('📝 Também marquei no site (fora do total):');
  assert.ok(aviso > linhas.indexOf('💰 Total: R$ 599,90'));
  assert.equal(linhas[aviso + 1], '• Ceia de 6 a 8 pessoas: Pudim (1 kg) x1 – R$ 89,90');
});

test('contato sem ceia escolhida: sem resumo (o botão usa a saudação própria)', () => {
  assert.equal(mensagemContato([], [], catalogo), null);
});

test('contato com carrinho vazio usa o que está marcado na ceia que o cliente está vendo', () => {
  const marcados = [item('s1', 'ceia-4', { farofa: 1 }), item('s2', 'ceia-10-12', { chester: 1 })];
  const msg = mensagemContato([], marcados, catalogo, 'ceia-10-12') ?? '';
  assert.match(msg, /🎄 Ceia: Ceia de 10 a 12 pessoas/);
  assert.match(msg, /💰 Total: R\$ 1\.699,80/);
  assert.match(msg, /fora do total\):\n• Ceia até 4 pessoas: Farofa especial \(1 kg\) x1/);
});

test('"Tirar dúvidas" sem nada marcado manda a ceia que está na tela', () => {
  const msg = mensagemContato([], [], catalogo, 'ceia-4') ?? '';
  assert.match(msg, /🎄 Ceia: Ceia até 4 pessoas/);
  assert.match(msg, /Sem adicionais/);
});

test('contato sem ceia em vista usa a primeira seleção marcada', () => {
  const msg = mensagemContato([], [item('s1', 'ceia-6-8', { pudim: 2 })], catalogo) ?? '';
  assert.match(msg, /🎄 Ceia: Ceia de 6 a 8 pessoas/);
  assert.match(msg, /• Pudim \(1 kg\) x2 – R\$ 179,80/);
});

test('"Tirar dúvidas" com carrinho montado manda o carrinho e diz sobre qual outra ceia é a dúvida', () => {
  const msg = mensagemContato([item('a', 'ceia-4', { chester: 1 })], [], catalogo, 'ceia-10-12') ?? '';
  const linhas = msg.split('\n');
  assert.ok(linhas.includes('• Chester assado (3 a 4 kg) x1 – R$ 299,90'));
  assert.ok(linhas.includes('💰 Total: R$ 899,80'));
  assert.equal(linhas.at(-2), '❓ Também quero saber sobre: Ceia de 10 a 12 pessoas');
});

test('sem a linha de dúvida quando a ceia na tela já está na mensagem', () => {
  assert.doesNotMatch(mensagemContato([item('a', 'ceia-4')], [], catalogo, 'ceia-4') ?? '', /❓/);
  assert.doesNotMatch(mensagemContato([item('a', 'ceia-4')], [item('s', 'ceia-6-8', { pudim: 1 })], catalogo, 'ceia-6-8') ?? '', /❓/);
  assert.doesNotMatch(mensagemContato([item('a', 'ceia-4')], [], catalogo) ?? '', /❓/);
});

test('link usa o número só com dígitos e codifica o texto inteiro, com emojis, & # + e quebras', () => {
  const texto = '🎄 A & B #1 + 100% R$ 5\nfim ➕💰';
  const link = linkWhatsApp(NUMERO, texto);
  assert.ok(link.startsWith(`https://api.whatsapp.com/send?phone=${NUMERO}&text=`));
  assert.doesNotMatch(link.split('&text=')[1], /[&#+\s]/);
  assert.equal(textoDoLink(link), texto);
  assert.equal(linkWhatsApp(NUMERO), `https://api.whatsapp.com/send?phone=${NUMERO}`);
});

test('pedido grande encurta os rótulos e mantém todos os itens, quantidades e o total', () => {
  const carrinho = Array.from({ length: 39 }, (_, i) =>
    item(`u${i}`, 'ceia-10-12', { chester: 1 + (i % 3), farofa: 2, pudim: 3, salmao: 1 }),
  );
  const resultado = linkPedidoWhatsApp(NUMERO, carrinho, catalogo, { pedido });
  assert.ok(resultado);
  assert.ok(resultado.link.length <= LIMITE_LINK, `link com ${resultado.link.length} caracteres`);
  const msg = textoDoLink(resultado.link);
  assert.equal(msg, resultado.mensagem);
  // 3 combinações diferentes, 13 de cada
  assert.equal(msg.match(/13x Ceia/g)?.length, 3);
  for (const nome of ['Chester assado x1', 'Chester assado x2', 'Chester assado x3', 'Farofa especial x2', 'Pudim x3', 'Salmão x1']) {
    assert.ok(msg.includes(nome), nome);
  }
  assert.match(msg, /💰 Total: R\$ /);
  assert.match(msg, /\*Endereço:\* Rua das Flores/);
});

test('mesmo um carrinho absurdo nunca perde itens', () => {
  const carrinho = Array.from({ length: 50 }, (_, i) =>
    item(`u${i}`, 'ceia-4', { chester: (i % 10) + 1, farofa: Math.floor(i / 10) + 1, pudim: 10, salmao: 10 }),
  );
  const resultado = linkPedidoWhatsApp(NUMERO, carrinho, catalogo, { pedido });
  assert.equal(resultado?.mensagem.match(/Ceia até/g)?.length, 50);
});
