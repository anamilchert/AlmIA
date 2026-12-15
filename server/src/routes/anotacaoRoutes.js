const express = require('express');
const { exigirPapel } = require('../middlewares/autenticar');
const {
  criarAnotacao, atualizarAnotacao, removerAnotacao
} = require('../controllers/anotacaoController');

const router = express.Router();

router.post('/', exigirPapel('gestor'), criarAnotacao);
router.patch('/:id', exigirPapel('gestor'), atualizarAnotacao);
router.delete('/:id', exigirPapel('gestor'), removerAnotacao);

module.exports = router;
