const express = require('express');
const { listarBloqueios, criarBloqueio, removerBloqueio } = require('../controllers/bloqueioController');

const router = express.Router();

router.get('/', listarBloqueios);
router.post('/', criarBloqueio);
router.delete('/:id', removerBloqueio);

module.exports = router;
