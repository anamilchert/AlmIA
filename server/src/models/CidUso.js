const mongoose = require('mongoose');

const cidUsoSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true },
    codigo: { type: String, required: true },
    descricao: { type: String, default: '' },
    usos: { type: Number, default: 0 },
    ultimoUsoEm: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

cidUsoSchema.index({ ownerId: 1, codigo: 1 }, { unique: true });
cidUsoSchema.index({ ownerId: 1, usos: -1 });

module.exports = mongoose.model('CidUso', cidUsoSchema);
