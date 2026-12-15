const mongoose = require('mongoose');
const enderecoSchema = require('../utils/enderecoSchema');

const TIPOS = ['simples', 'controle_especial'];
const STATUS = ['emitida', 'cancelada'];

const itemSchema = new mongoose.Schema(
  {
    medicamento: { type: String, required: true, trim: true },
    posologia: { type: String, required: true, trim: true },
    quantidade: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const receitaSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true },

    pacienteId: { type: mongoose.Schema.Types.ObjectId, ref: 'Paciente', required: true },
    anotacaoId: { type: mongoose.Schema.Types.ObjectId, ref: 'Anotacao', default: null },
    pacienteNome: { type: String, required: true, trim: true },
    pacienteEndereco: { type: enderecoSchema, default: () => ({}) },

    tipo: { type: String, enum: TIPOS, required: true },
    medico: { type: String, required: true, trim: true },
    crm: { type: String, default: '', trim: true },

    itens: { type: [itemSchema], default: [] },
    observacoes: { type: String, default: '', trim: true, maxlength: 500 },

    emitidaEm: { type: Date, default: Date.now },
    validadeAte: { type: Date, default: null },
    emitidaPor: { type: String, default: '' },

    status: { type: String, enum: STATUS, default: 'emitida' },
    canceladaEm: { type: Date, default: null },
    canceladaPor: { type: String, default: '' },
    motivoCancelamento: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

receitaSchema.index({ ownerId: 1, emitidaEm: -1 });

module.exports = mongoose.model('Receita', receitaSchema);
module.exports.TIPOS = TIPOS;
module.exports.STATUS = STATUS;
