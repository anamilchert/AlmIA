const express = require('express');
const multer = require('multer');
const { exigirPapel } = require('../middlewares/autenticar');
const { transcrever, resumir } = require('../controllers/consultaIAController');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 }
});

function receberAudio(req, res, next) {
  upload.single('audio')(req, res, (err) => {
    if (err) return res.status(413).json({ erro: 'O trecho de áudio é grande demais.' });
    return next();
  });
}

router.use(exigirPapel('gestor'));
router.post('/transcrever', receberAudio, transcrever);
router.post('/resumir', resumir);

module.exports = router;
