const mongoose = require('mongoose');

const TIPOS = ['afastamento', 'comparecimento', 'acompanhante'];
const STATUS = ['emitido', 'cancelado'];

const atestadoSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true },

    pacienteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Paciente', required: true },
    anotacaoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Anotacao', default: null },
    pacienteNome: { type: String, required: true, trim: true },

    tipo: { type: String, enum: TIPOS, required: true },
    medico: { type: String, required: true, trim: true },
    crm: { type: String, default: '', trim: true },

    data: { type: Date, required: true },
    diasAfastamento: { type: Number, default: null },
    horaInicio: { type: String, default: '' },
    horaFim: { type: String, default: '' },
    acompanhanteNome: { type: String, default: '', trim: true },

    cid: { type: String, default: '', trim: true },
    cidAutorizado: { type: Boolean, default: false },

    texto: { type: String, required: true, trim: true, maxlength: 2000 },

    emitidoEm: { type: Date, default: Date.now },
    emitidoPor: { type: String, default: '' },

    status: { type: String, enum: STATUS, default: 'emitido' },
    canceladoEm: { type: Date, default: null },
    canceladoPor: { type: String, default: '' },
    motivoCancelamento: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

atestadoSchema.index({ ownerId: 1, emitidoEm: -1 });
atestadoSchema.index({ ownerId: 1, pacienteId: 1 });

module.exports = mongoose.model('Atestado', atestadoSchema);
module.exports.TIPOS = TIPOS;
module.exports.STATUS = STATUS;
