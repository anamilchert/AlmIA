const CidUso = require('../models/CidUso');
const { buscarCids, cidsComuns, obterCid, normalizarCodigo } = require('../utils/cid');

const LIMITE_RECOMENDADOS = 8;
const LIMITE_RESULTADOS = 15;
const MAX_CONSULTA = 80;

async function recomendados(ownerId) {
  const usados = await CidUso.find({ ownerId })
    .sort({ usos: -1, ultimoUsoEm: -1 })
    .limit(LIMITE_RECOMENDADOS)
    .lean();

  const lista = usados
    .map((u) => ({ cid: obterCid(u.codigo), usos: u.usos }))
    .filter(({ cid }) => cid)
    .map(({ cid, usos }) => ({ ...cid, usos }));

  const jaIncluidos = new Set(lista.map((c) => c.codigo));
  for (const comum of cidsComuns()) {
    if (lista.length >= LIMITE_RECOMENDADOS) break;
    if (!jaIncluidos.has(comum.codigo)) lista.push(comum);
  }
  return lista;
}

async function buscarCid(req, res) {
  try {
    const consulta = String(req.query.q || '').trim().slice(0, MAX_CONSULTA);

    if (!consulta) {
      return res.json({ recomendados: true, resultados: await recomendados(req.ownerId) });
    }

    const usados = await CidUso.find({ ownerId: req.ownerId }).sort({ usos: -1 }).limit(200).lean();
    const usos = Object.fromEntries(usados.map((u) => [u.codigo, u.usos]));
    res.json({ recomendados: false, resultados: buscarCids(consulta, { limite: LIMITE_RESULTADOS, usos }) });
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao buscar CID.' });
  }
}

async function registrarUsoCid(ownerId, codigo) {
  const cid = obterCid(codigo);
  if (!cid) return false;
  await CidUso.updateOne(
    { ownerId, codigo: cid.codigo },
    { $inc: { usos: 1 }, $set: { descricao: cid.descricao, ultimoUsoEm: new Date() } },
    { upsert: true }
  );
  return true;
}

module.exports = { buscarCid, registrarUsoCid, normalizarCodigo };
