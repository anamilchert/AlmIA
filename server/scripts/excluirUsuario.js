require('dotenv').config();
const mongoose = require('mongoose');
const Usuario = require('../src/models/Usuario');
const Paciente = require('../src/models/Paciente');
const Conversa = require('../src/models/Conversa');
const Agendamento = require('../src/models/Agendamento');
const ClinicConfig = require('../src/models/ClinicConfig');

async function main() {
  const [emailArg, ...flags] = process.argv.slice(2);
  const confirmar = flags.includes('--confirmar');
  const comDados = flags.includes('--com-dados');

  if (!emailArg) {
    console.error('Uso: node scripts/excluirUsuario.js email [--confirmar] [--com-dados]');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const usuario = await Usuario.findOne({ email: emailArg.toLowerCase() });
  if (!usuario) {
    console.error('Usuário não encontrado.');
    await mongoose.disconnect();
    process.exit(1);
  }

  const { ownerId } = usuario;
  const outros = await Usuario.countDocuments({ ownerId, _id: { $ne: usuario._id } });
  const dados = {
    pacientes: await Paciente.countDocuments({ ownerId }),
    conversas: await Conversa.countDocuments({ ownerId }),
    agendamentos: await Agendamento.countDocuments({ ownerId }),
    configuracoes: await ClinicConfig.countDocuments({ owner: ownerId }),
  };

  console.log(`Usuário: ${usuario.email} (${usuario.papel}) | clínica ${ownerId}`);
  console.log(`Outros usuários na mesma clínica: ${outros}`);
  console.log('Dados ligados a essa clínica:', dados);

  if (!confirmar) {
    console.log('SIMULAÇÃO: nada foi apagado. Rode de novo com --confirmar.');
    await mongoose.disconnect();
    return;
  }

  await Usuario.deleteOne({ _id: usuario._id });
  console.log('Usuário excluído.');

  if (comDados) {
    if (outros > 0) {
      console.log('Há outros usuários nessa clínica: os dados foram mantidos.');
    } else {
      await Promise.all([
        Paciente.deleteMany({ ownerId }),
        Conversa.deleteMany({ ownerId }),
        Agendamento.deleteMany({ ownerId }),
        ClinicConfig.deleteMany({ owner: ownerId }),
      ]);
      console.log('Dados da clínica excluídos.');
    }
  }
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});