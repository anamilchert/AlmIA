const mongoose = require('mongoose');

const anotacaoSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true },

    pacienteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Paciente', required: true },
    agendamentoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Agendamento', default: null },

    especialidade: { type: String, default: '', trim: true },
    medico: { type: String, default: '', trim: true },
    consultaEm: { type: Date, default: null },

    texto: { type: String, required: true, trim: true, maxlength: 5000 },

    autorId: { type: String, required: true },
    autorNome: { type: String, default: '', trim: true },

    criadaEm: { type: Date, default: Date.now },
    editadaEm: { type: Date, default: null },
  },
  { timestamps: true }
);

anotacaoSchema.index({ ownerId: 1, pacienteId: 1, criadaEm: -1 });

module.exports = mongoose.model('Anotacao', anotacaoSchema);
