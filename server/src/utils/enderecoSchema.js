const mongoose = require('mongoose');

const enderecoSchema = new mongoose.Schema(
  {
    cep: { type: String, default: '', trim: true, maxlength: 9 },
    rua: { type: String, default: '', trim: true, maxlength: 150 },
    numero: { type: String, default: '', trim: true, maxlength: 20 },
    complemento: { type: String, default: '', trim: true, maxlength: 80 },
    bairro: { type: String, default: '', trim: true, maxlength: 80 },
    cidade: { type: String, default: '', trim: true, maxlength: 80 },
    estado: { type: String, default: '', trim: true, uppercase: true, maxlength: 2 },
  },
  { _id: false }
);

module.exports = enderecoSchema;
