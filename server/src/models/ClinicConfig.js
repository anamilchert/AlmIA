const mongoose = require('mongoose');

const intervaloSchema = new mongoose.Schema(
  {
    inicio: { type: String, default: '' },
    fim: { type: String, default: '' },
  },
  { _id: false }
);

const horarioDiaSchema = new mongoose.Schema(
  {
    dia: { type: String, required: true },
    ativo: { type: Boolean, default: false },
    abertura: { type: String, default: '' },
    fechamento: { type: String, default: '' },
    intervalos: { type: [intervaloSchema], default: [] },
  },
  { _id: false }
);

const bloqueioSchema = new mongoose.Schema(
  {
    inicio: { type: String, required: true },
    fim: { type: String, required: true },
    motivo: { type: String, default: '', trim: true, maxlength: 120 },
  },
  { _id: false }
);

const preparoExameSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true },
    instrucoes: { type: String, default: '' },
  },
  { _id: false }
);

const medicoSchema = new mongoose.Schema(
  {
    nome: { type: String, required: true, trim: true },
    especialidade: { type: String, default: '', trim: true },
    crm: { type: String, default: '', trim: true, maxlength: 30 },
    valorConsulta: { type: Number, default: null, min: 0 },
    atendeConvenio: { type: Boolean, default: true },
    convenios: { type: [String], default: [] },
    informacoesExtras: { type: String, default: '', trim: true, maxlength: 500 },
  },
  { _id: false }
);

const clinicConfigSchema = new mongoose.Schema(
  {
    owner: {
      type: String,
      required: true,
      unique: true,
    },

    dadosGerais: {
      nomeClinica: { type: String, trim: true, default: '' },
      telefonePrincipal: { type: String, trim: true, default: '' },
      endereco: { type: String, trim: true, default: '' },
    },

    horarios: {
      type: [horarioDiaSchema],
      default: () => [
        { dia: 'Seg', ativo: true, abertura: '07:00', fechamento: '18:00' },
        { dia: 'Ter', ativo: true, abertura: '07:00', fechamento: '18:00' },
        { dia: 'Qua', ativo: true, abertura: '07:00', fechamento: '18:00' },
        { dia: 'Qui', ativo: true, abertura: '07:00', fechamento: '18:00' },
        { dia: 'Sex', ativo: true, abertura: '07:00', fechamento: '18:00' },
        { dia: 'Sáb', ativo: true, abertura: '08:00', fechamento: '13:00' },
        { dia: 'Dom', ativo: false, abertura: '', fechamento: '' },
      ],
    },

    bloqueios: { type: [bloqueioSchema], default: [] },

    convenios: { type: [String], default: [] },
    listaEspecialidades: { type: [String], default: [] },

    medicos: { type: [medicoSchema], default: [] },

    preparoExames: { type: [preparoExameSchema], default: [] },

    mensagensBot: {
      boasVindas: { type: String, default: '' },
      transferenciaHumano: { type: String, default: '' },
      foraHorario: { type: String, default: '' },
      encerramento: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ClinicConfig', clinicConfigSchema);