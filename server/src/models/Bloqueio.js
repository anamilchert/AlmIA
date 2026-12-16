const mongoose = require('mongoose');

const bloqueioSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true },

    inicio: { type: String, required: true },
    fim: { type: String, required: true },

    horaInicio: { type: String, default: '' },
    horaFim: { type: String, default: '' },

    motivo: { type: String, default: '', trim: true, maxlength: 120 },

    criadoPorId: { type: String, default: '' }
  },
  { timestamps: true }
);

bloqueioSchema.index({ ownerId: 1, inicio: 1, fim: 1 });

module.exports = mongoose.model('Bloqueio', bloqueioSchema);
