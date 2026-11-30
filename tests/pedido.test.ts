import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatarBRL } from '../src/lib/formato.ts';
import {
  capacidadePedido,
  linkWhatsApp,
  pedidosAbertos,
  resumirPedido,
  dividirPagamento,
  textoSeguro,
  validarCliente,
  valorExtras,
  type DadosCliente,
} from '../src/lib/pedido.ts';
import type { Ceia, Extra, ItemCarrinho } from '../src/types.ts';

const ceias = [
  { id: 'ceia-4', nome: 'Ceia até 4 pessoas', pessoas: 'até 4 pessoas', maxPessoas: 4, preco: 599.9 },
  { id: 'ceia-6-8', nome: 'Ceia de 6 a 8 pessoas', pessoas: '6 a 8 pessoas', maxPessoas: 8, preco: 999.9 },
] as Ceia[];
const extras: Extra[] = [
  { id: 'farofa', nome: 'Farofa de castanhas', porcao: '500 g' },
  { id: 'chester', nome: 'Chester inteiro extra', porcao: '1 unidade', preco: 200 },
];
const catalogo = { ceias, extras };

const itens: ItemCarrinho[] = [
  { uid: 'a', ceiaId: 'ceia-6-8', extras: { farofa: 2, chester: 1 } },
  { uid: 'b', ceiaId: 'ceia-4', extras: {} },
];

const cliente: DadosCliente = {
  nome: '  Maria Silva ',
  endereco: 'Rua das Flores, 100 - Florianópolis',
  observacoes: 'Sem lactose na sobremesa',
};

test('formata valores em reais', () => {
  assert.equal(formatarBRL(1399.9).replace(/\s/g, ' '), 'R$ 1.399,90');
  assert.equal(formatarBRL(599.9).replace(/\s/g, ' '), 'R$ 599,90');
});

test('resume o pedido somando ceias e extras com preço', () => {
  const r = resumirPedido(itens, catalogo);
  assert.equal(r.ceias.length, 2);
  assert.equal(r.ceias[0].extras.length, 2);
  assert.equal(r.total, 1799.8);
  assert.equal(r.temValorACombinar, true);
  assert.equal(resumirPedido([itens[1]], catalogo).temValorACombinar, false);
});

test('soma a capacidade de pessoas das ceias do pedido', () => {
  assert.equal(capacidadePedido(itens, ceias), 12);
  assert.equal(capacidadePedido([], ceias), 0);
});

test('valida nome, endereço e observações (data e convidados não são mais pedidos)', () => {
  assert.deepEqual(validarCliente(cliente), {});
  const erros = validarCliente({ nome: 'A', endereco: 'x', observacoes: '' });
  assert.ok(erros.nome && erros.endereco);
  assert.ok(validarCliente({ ...cliente, observacoes: 'x'.repeat(501) }).observacoes);
});

test('aceita pedidos até o último dia do prazo e recusa depois', () => {
  assert.equal(pedidosAbertos('2026-10-20', '2026-12-20'), true);
  assert.equal(pedidosAbertos('2026-12-20', '2026-12-20'), true);
  assert.equal(pedidosAbertos('2026-12-21', '2026-12-20'), false);
});

test('soma o valor dos adicionais com preço para o total ao vivo da ceia', () => {
  assert.equal(valorExtras({ chester: 2 }, extras), 400);
  assert.equal(valorExtras({ farofa: 3 }, extras), 0);
  assert.equal(valorExtras({}, extras), 0);
  assert.equal(valorExtras({ chester: 1, inexistente: 4 }, extras), 200);
  assert.equal(valorExtras({ a: 3 }, [{ id: 'a', nome: 'A', porcao: '1 kg', preco: 29.9 }]), 89.7);
});

test('textoSeguro limpa invisíveis e formatação, mas mantém acentos e emojis', () => {
  assert.equal(textoSeguro('  João\t da   Silva  '), 'João da Silva');
  assert.equal(textoSeguro('Ana\u202E\u2066\u200F\uFEFF'), 'Ana');
  assert.equal(textoSeguro('*negrito* _itálico_ ~riscado~ `mono`'), 'negrito itálico riscado mono');
  assert.equal(textoSeguro('Chef 👨\u200D🍳 ção'), 'Chef 👨\u200D🍳 ção');
});

test('nome feito só de caracteres invisíveis não passa na validação', () => {
  const erros = validarCliente({ ...cliente, nome: '\u202E\u202E\u200B ', endereco: '\u200B\u200B\u200B\u200B\u200B\u200B' });
  assert.ok(erros.nome);
  assert.ok(erros.endereco);
});

test('textoSeguro remove metade de emoji, preenchedores invisíveis e caracteres de tag', () => {
  const metadeDeEmoji = 'Ana \uD83D';
  assert.equal(textoSeguro(metadeDeEmoji), 'Ana');
  assert.doesNotThrow(() => linkWhatsApp('55', textoSeguro(metadeDeEmoji)));
  assert.equal(textoSeguro('Bia\u3164\u2800\u034F\u115F\u1160\uFFA0\u{E0041}\u206A'), 'Bia');
  assert.equal(textoSeguro('Chef 👨\u200D🍳'), 'Chef 👨\u200D🍳');
});

test('nome precisa ter letra e endereço precisa ter letra ou número', () => {
  assert.ok(validarCliente({ ...cliente, nome: '!!!' }).nome);
  assert.ok(validarCliente({ ...cliente, nome: '\u3164\u3164\u3164' }).nome);
  assert.ok(validarCliente({ ...cliente, endereco: '-----.' }).endereco);
  assert.deepEqual(validarCliente({ ...cliente, nome: 'Zé', endereco: 'Rua 7, 10' }), {});
});

test('divide o pagamento: 50% na hora do pedido e 50% na entrega', () => {
  assert.deepEqual(dividirPagamento(1489.6), { noPedido: 744.8, naEntrega: 744.8 });
  assert.deepEqual(dividirPagamento(599.9), { noPedido: 299.95, naEntrega: 299.95 });
  assert.deepEqual(dividirPagamento(100.01), { noPedido: 50.01, naEntrega: 50 });
  assert.deepEqual(dividirPagamento(0), { noPedido: 0, naEntrega: 0 });
});
