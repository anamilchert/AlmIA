const ClinicConfig = require('../models/ClinicConfig');
const { normalizarBloqueios } = require('../utils/bloqueios');


exports.getConfig = async (req, res) => {
  try {
    const ownerId = req.ownerId;
    let config = await ClinicConfig.findOne({ owner: ownerId });

    if (!config) {
      config = await ClinicConfig.create({
        owner: ownerId,
        dadosGerais: { nomeClinica: '' },
      });
    }

    return res.status(200).json(config);
  } catch (err) {
    console.error('Erro ao buscar configuração da clínica:', err);
    return res.status(500).json({ message: 'Erro ao buscar configuração da clínica.' });
  }
};

exports.updateConfig = async (req, res) => {
  try {
    const ownerId = req.ownerId;
    const {
      dadosGerais,
      horarios,
      bloqueios,
      convenios,
      listaEspecialidades,
      medicos,
      preparoExames,
      mensagensBot,
    } = req.body;

    let bloqueiosLimpos;
    if (bloqueios !== undefined) {
      const resultado = normalizarBloqueios(bloqueios);
      if (resultado.erro) return res.status(400).json({ message: resultado.erro });
      bloqueiosLimpos = resultado.lista;
    }

    const updated = await ClinicConfig.findOneAndUpdate(
      { owner: ownerId },
      {
        $set: {
          ...(dadosGerais && { dadosGerais }),
          ...(horarios && { horarios }),
          ...(bloqueiosLimpos && { bloqueios: bloqueiosLimpos }),
          ...(convenios && { convenios }),
          ...(listaEspecialidades && { listaEspecialidades }),
          ...(medicos && { medicos }),
          ...(preparoExames && { preparoExames }),
          ...(mensagensBot && { mensagensBot }),
        },
      },
      { new: true, upsert: true, runValidators: true }
    );

    return res.status(200).json(updated);
  } catch (err) {
    console.error('Erro ao salvar configuração da clínica:', err);
    return res.status(500).json({ message: 'Erro ao salvar configuração da clínica.' });
  }
};

exports.buildContextoParaIA = async (ownerId) => {
  const config = await ClinicConfig.findOne({ owner: ownerId });
  if (!config) return '';

    const horariosTexto = config.horarios
    .filter((h) => h.ativo)
    .map((h) => {
      const pausas = (h.intervalos || []).map((i) => `${i.inicio}–${i.fim}`).join(' e ');
      return `${h.dia}: ${h.abertura}–${h.fechamento}${pausas ? ` (intervalo ${pausas})` : ''}`;
    })
    .join(', ');

  const exemplosPreparo = config.preparoExames
    .map((ex) => `- ${ex.nome}: ${ex.instrucoes}`)
    .join('\n');

  const especialidadesTexto = (config.listaEspecialidades || []).join(', ');

  const medicosTexto = (config.medicos || [])
    .map((m) => {
      const titulo = m.especialidade ? `${m.nome} (${m.especialidade})` : m.nome;
      const partes = [];
      const valor = Number.isFinite(m.valorConsulta)
        ? `R$ ${m.valorConsulta.toFixed(2).replace('.', ',')}`
        : 'valor não informado';
      partes.push(`consulta particular ${valor}`);
      if (m.atendeConvenio === false || !(config.convenios || []).length) {
        partes.push('atende apenas particular');
      } else if ((m.convenios || []).length) {
        partes.push(`convênios aceitos: ${m.convenios.join(', ')}`);
      } else {
        partes.push(`convênios aceitos: ${config.convenios.join(', ')}`);
      }
      if (m.informacoesExtras) partes.push(`informações extras: ${m.informacoesExtras}`);
      return partes.length ? `- ${titulo}: ${partes.join('; ')}` : `- ${titulo}`;
    })
    .join('\n');
    
  const hojeChave = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const bloqueiosTexto = (config.bloqueios || [])
    .filter((b) => (b.fim || b.inicio) >= hojeChave)
    .map((b) => {
      const periodo = b.fim && b.fim !== b.inicio ? `${b.inicio} a ${b.fim}` : b.inicio;
      return `${periodo}${b.motivo ? ` (${b.motivo})` : ''}`;
    })
    .join(', ');

  return `
Nome da clínica: ${config.dadosGerais.nomeClinica}
Especialidades: ${especialidadesTexto}
Médicos:
${medicosTexto}
Endereço: ${config.dadosGerais.endereco}
Telefone: ${config.dadosGerais.telefonePrincipal}
Horário de funcionamento: ${horariosTexto}${bloqueiosTexto ? `\nDias sem atendimento (agenda fechada): ${bloqueiosTexto}` : ''}
Convênios aceitos: ${config.convenios.join(', ')}
Consulta particular: a clínica atende particular

Mensagem de boas-vindas padrão: ${config.mensagensBot.boasVindas}
Mensagem fora do horário: ${config.mensagensBot.foraHorario}

Preparo de exames:
${exemplosPreparo}
  `.trim();
};