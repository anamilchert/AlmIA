const express = require('express');
const router = express.Router();
const { buscarCid } = require('../controllers/cidController');

router.get('/', buscarCid);

module.exports = router;
