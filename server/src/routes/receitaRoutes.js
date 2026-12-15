const express = require('express');
const router = express.Router();
const { exigirPapel } = require('../middlewares/autenticar');
const { listarReceitas, criarReceita, cancelarReceita } = require('../controllers/receitaController');

router.get('/', listarReceitas);
router.post('/', exigirPapel('gestor'), criarReceita);
router.patch('/:id/cancelar', exigirPapel('gestor'), cancelarReceita);

module.exports = router;
