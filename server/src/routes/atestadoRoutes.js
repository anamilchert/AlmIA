const express = require('express');
const router = express.Router();
const { listarAtestados, criarAtestado, cancelarAtestado } = require('../controllers/atestadoController');

router.get('/', listarAtestados);
router.post('/', criarAtestado);
router.patch('/:id/cancelar', cancelarAtestado);

module.exports = router;
