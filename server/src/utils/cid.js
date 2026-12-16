const lista = require('../data/cid10.json');

const COMUNS = ['J00', 'J06.9', 'J11.1', 'A09', 'M54.5', 'R51', 'K29.7', 'I10', 'E11', 'F41.1', 'R50.9', 'H10.9'];
const REGEX_CODIGO = /^[A-Z]\d{2}(\.\d{1,2})?$/;

function normalizar(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

const cids = lista.map(([codigo, descricao]) => ({
  codigo,
  descricao,
  chaveCodigo: normalizar(codigo),
  chaveDescricao: normalizar(descricao)
}));

const porCodigo = new Map(cids.map((c) => [c.codigo, c]));

function publico(c) {
  return { codigo: c.codigo, descricao: c.descricao };
}

function normalizarCodigo(codigo) {
  const texto = String(codigo || '').trim().toUpperCase();
  if (/^[A-Z]\d{3}$/.test(texto)) return `${texto.slice(0, 3)}.${texto.slice(3)}`;
  return texto;
}

function obterCid(codigo) {
  const c = porCodigo.get(normalizarCodigo(codigo));
  return c ? publico(c) : null;
}

function codigoValido(codigo) {
  return REGEX_CODIGO.test(normalizarCodigo(codigo));
}

function pontuar(cid, termo, palavras, usos) {
  const codigo = normalizar(normalizarCodigo(termo));
  let pontos = 0;

  if (cid.chaveCodigo === codigo) pontos += 1000;
  else if (cid.chaveCodigo.startsWith(codigo)) pontos += 600;

  const descricao = cid.chaveDescricao;
  if (descricao.startsWith(termo)) pontos += 300;
  const inicioDePalavra = palavras.every((p) => descricao.split(/[\s,/()-]+/).some((w) => w.startsWith(p)));
  if (inicioDePalavra) pontos += 150;

  pontos += Math.min(usos[cid.codigo] || 0, 100) * 5;
  pontos -= cid.codigo.length;
  return pontos;
}

function buscarCids(consulta, { limite = 15, usos = {} } = {}) {
  const bruto = String(consulta || '').trim();
  const termo = normalizar(/^[A-Za-z]\d{3}$/.test(bruto) ? normalizarCodigo(bruto) : bruto);
  if (!termo) return [];
  const palavras = termo.split(/\s+/).filter(Boolean);

  return cids
    .filter((c) => palavras.every((p) => c.chaveCodigo.includes(p) || c.chaveDescricao.includes(p)))
    .map((c) => ({ c, pontos: pontuar(c, termo, palavras, usos) }))
    .sort((a, b) => b.pontos - a.pontos || a.c.codigo.localeCompare(b.c.codigo))
    .slice(0, limite)
    .map(({ c }) => publico(c));
}

function cidsComuns() {
  return COMUNS.map(obterCid).filter(Boolean);
}

module.exports = { normalizar, normalizarCodigo, codigoValido, obterCid, buscarCids, cidsComuns, COMUNS };
