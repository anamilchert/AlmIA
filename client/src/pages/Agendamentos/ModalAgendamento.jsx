import { useEffect, useState } from 'react';
import { X, Search, UserPlus } from 'lucide-react';
import { listarPacientes, criarPaciente } from '../../api/pacienteApi';
import EnderecoFields from '../../Components/EnderecoFields/EnderecoFields';
import { ENDERECO_VAZIO, enderecoVazio, normalizarEndereco } from '../../utils/endereco';
import { criarAgendamento } from '../../api/agendamentoApi';
import { getClinicConfig } from '../../api/clinicConfigApi';
import {
  bloqueioDiaInteiro, bloqueioNoHorario, bloqueiosDoDia, ehDiaInteiro, mensagemBloqueio
} from '../../utils/bloqueios';
import './ModalAgendamento.css';

function pad(n) {
  return String(n).padStart(2, '0');
}

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const PASSO_MINUTOS = 30;

function paraMinutos(hora) {
  const [h, m] = String(hora || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function gerarHorarios(janela) {
  if (!janela || !janela.ativo) return [];
  const inicio = paraMinutos(janela.abertura);
  const fim = paraMinutos(janela.fechamento);
  if (inicio === null || fim === null) return [];
  const pausas = (janela.intervalos ?? [])
    .map((i) => ({ ini: paraMinutos(i.inicio), fim: paraMinutos(i.fim) }))
    .filter((i) => i.ini !== null && i.fim !== null);
  const horarios = [];
  for (let m = inicio; m + PASSO_MINUTOS <= fim; m += PASSO_MINUTOS) {
    if (pausas.some((p) => m < p.fim && m + PASSO_MINUTOS > p.ini)) continue;
    horarios.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  }
  return horarios;
}

function chaveDia(data) {
  const d = new Date(data);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function horaDe(data) {
  const d = new Date(data);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function CadastroPaciente({ nomeInicial, onCadastrado, onFechar }) {
  const [form, setForm] = useState({
    nome: nomeInicial || '', telefone: '', dataNascimento: '', email: '', endereco: ENDERECO_VAZIO
  });
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  function mudar(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.nome.trim()) {
      setErro('Nome é obrigatório.');
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const dados = {
        nome: form.nome.trim(),
        telefone: form.telefone.trim(),
        email: form.email.trim(),
      };
      if (!enderecoVazio(form.endereco)) dados.endereco = normalizarEndereco(form.endereco);
      if (form.dataNascimento) dados.dataNascimento = form.dataNascimento;
      const novo = await criarPaciente(dados);
      onCadastrado(novo);
    } catch (err) {
      setErro(err.message);
      setSalvando(false);
    }
  }

  return (
    <div className="mdl-overlay mdl-overlay-topo">
      <form className="mdl mdl-pequeno" onSubmit={handleSubmit}>
        <div className="mdl-head">
          <h2>Cadastrar paciente</h2>
          <button type="button" className="mdl-fechar" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="mdl-corpo">
          <label className="mdl-campo">
            <span>Nome completo</span>
            <input value={form.nome} onChange={(e) => mudar('nome', e.target.value)} autoFocus />
          </label>
          <label className="mdl-campo">
            <span>Telefone (WhatsApp)</span>
            <input value={form.telefone} onChange={(e) => mudar('telefone', e.target.value)}
              placeholder="5547999999999" />
          </label>
          <div className="mdl-linha">
            <label className="mdl-campo">
              <span>Data de nascimento</span>
              <input type="date" value={form.dataNascimento}
                onChange={(e) => mudar('dataNascimento', e.target.value)} />
            </label>
            <label className="mdl-campo">
              <span>E-mail</span>
              <input type="email" value={form.email} onChange={(e) => mudar('email', e.target.value)} />
            </label>
          </div>
          <div className="mdl-campo">
            <span>Endereço</span>
            <EnderecoFields idPrefix="cad-end" value={form.endereco}
              onChange={(endereco) => mudar('endereco', endereco)} />
          </div>
          {erro && <div className="mdl-erro">{erro}</div>}
        </div>
        <div className="mdl-rodape">
          <button type="button" className="mdl-btn" onClick={onFechar}>Cancelar</button>
          <button type="submit" className="mdl-btn mdl-btn-primario" disabled={salvando}>
            {salvando ? 'Cadastrando...' : 'Cadastrar'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ModalAgendamento({ dataInicial, agendamentos, bloqueios = [], onFechar, onSalvo }) {
  const hoje = chaveDia(new Date());
  const [pacientes, setPacientes] = useState([]);
  const [config, setConfig] = useState({ listaEspecialidades: [], medicos: [] });
  const [busca, setBusca] = useState('');
  const [listaAberta, setListaAberta] = useState(false);
  const [paciente, setPaciente] = useState(null);
  const [cadastrando, setCadastrando] = useState(false);
  const [especialidade, setEspecialidade] = useState('');
  const [medico, setMedico] = useState('');
  const [data, setData] = useState(dataInicial || hoje);
  const [hora, setHora] = useState('');
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    listarPacientes().then(setPacientes).catch(() => setPacientes([]));
    getClinicConfig().then(setConfig).catch(() => {});
  }, []);

  const especialidades = config.listaEspecialidades || [];
  const medicosDaEspecialidade = (config.medicos || []).filter(
    (m) => !especialidade || !m.especialidade || m.especialidade === especialidade
  );

  const filtrados = pacientes
    .filter((p) => p.nome.toLowerCase().includes(busca.toLowerCase()))
    .slice(0, 6);

  function escolherPaciente(p) {
    setPaciente(p);
    setBusca('');
    setListaAberta(false);
  }

  function aoCadastrar(novo) {
    setPacientes((lista) => [...lista, novo]);
    escolherPaciente(novo);
    setCadastrando(false);
  }

  const agora = new Date();
  const horaAgora = `${pad(agora.getHours())}:${pad(agora.getMinutes())}`;
  const medicoNorm = medico.trim().toLowerCase();

  const diaSemana = DIAS[new Date(`${data}T12:00:00`).getDay()];
  const janela = (config.horarios ?? []).find((h) => h.dia === diaSemana);
  const diaFechado = bloqueioDiaInteiro(bloqueios, data);
  const bloqueiosParciais = bloqueiosDoDia(bloqueios, data).filter((b) => !ehDiaInteiro(b));
  const horariosDoDia = diaFechado ? [] : gerarHorarios(janela);

  const ocupados = new Set(
    agendamentos
      .filter((a) => a.status !== 'cancelado' && chaveDia(a.data) === data
        && (a.medico || '').trim().toLowerCase() === medicoNorm)
      .map((a) => horaDe(a.data))
  );

  function indisponivel(h) {
    return ocupados.has(h) || bloqueioNoHorario(bloqueios, data, h) !== null || (data === hoje && h <= horaAgora);
  }

  function mudarData(valor) {
    setData(valor);
    setHora('');
  }

  async function handleSalvar(e) {
    e.preventDefault();
    if (!paciente) return setErro('Escolha um paciente.');
    if (!especialidade) return setErro('Escolha a especialidade.');
    if (!data || !hora) return setErro('Escolha a data e o horário.');
    setErro(null);
    setSalvando(true);
    try {
      await criarAgendamento({
        pacienteId: paciente._id,
        nome: paciente.nome,
        telefone: paciente.telefone || '',
        especialidade,
        medico,
        data: new Date(`${data}T${hora}`).toISOString(),
        status: 'confirmado',
        origem: 'recepcao'
      });
      onSalvo();
    } catch (err) {
      setErro(err.message);
      setSalvando(false);
    }
  }

  const manha = horariosDoDia.filter((h) => h < '12:00');
  const tarde = horariosDoDia.filter((h) => h >= '12:00');

    function renderGrade(titulo, horarios) {
    if (!horarios.length) return null;
    return (
      <div className="hora-bloco">
        <div className="hora-titulo">{titulo}</div>
        <div className="hora-grade">
          {horarios.map((h) => (
            <button
              type="button"
              key={h}
              className={`hora-chip ${hora === h ? 'ativo' : ''}`}
              disabled={indisponivel(h)}
              onClick={() => setHora(h)}
            >
              {h}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mdl-overlay" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <form className="mdl" onSubmit={handleSalvar}>
        <div className="mdl-head">
          <h2>Novo agendamento</h2>
          <button type="button" className="mdl-fechar" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="mdl-corpo">
          <div className="mdl-campo">
            <span>Paciente</span>
            {paciente ? (
              <div className="pac-escolhido">
                <div className="pac-avatar">
                  {paciente.nome.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase()}
                </div>
                <div className="pac-dados">
                  <strong>{paciente.nome}</strong>
                  <small>{paciente.telefone || 'sem telefone'}</small>
                </div>
                <button type="button" className="mdl-link" onClick={() => setPaciente(null)}>
                  Trocar
                </button>
              </div>
            ) : (
              <div className="pac-busca">
                <div className="pac-input">
                  <Search size={15} />
                  <input
                    placeholder="Buscar paciente pelo nome..."
                    value={busca}
                    onChange={(e) => { setBusca(e.target.value); setListaAberta(true); }}
                    onFocus={() => setListaAberta(true)}
                  />
                </div>
                {listaAberta && (
                  <div className="pac-lista">
                    {filtrados.map((p) => (
                      <button type="button" key={p._id} className="pac-opcao"
                        onClick={() => escolherPaciente(p)}>
                        <strong>{p.nome}</strong>
                        <small>{p.telefone || 'sem telefone'}</small>
                      </button>
                    ))}
                    {filtrados.length === 0 && (
                      <div className="pac-vazio">Nenhum paciente encontrado.</div>
                    )}
                    <button type="button" className="pac-opcao pac-novo"
                      onClick={() => setCadastrando(true)}>
                      <UserPlus size={15} /> Cadastrar novo paciente
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mdl-linha">
            <label className="mdl-campo">
              <span>Especialidade</span>
              <select
                value={especialidade}
                onChange={(e) => { setEspecialidade(e.target.value); setMedico(''); setHora(''); }}
              >
                <option value="">Selecione...</option>
                {especialidades.map((e) => (
                  <option key={e} value={e}>{e}</option>
                ))}
              </select>
            </label>
            <label className="mdl-campo">
              <span>Médico</span>
              <select
                value={medico}
                onChange={(e) => { setMedico(e.target.value); setHora(''); }}
                disabled={!especialidade}
              >
                <option value="">Qualquer</option>
                {medicosDaEspecialidade.map((m) => (
                  <option key={`${m.nome}-${m.especialidade}`} value={m.nome}>{m.nome}</option>
                ))}
              </select>
            </label>
          </div>
          {especialidades.length === 0 && (
            <div className="mdl-dica">
              Nenhuma especialidade cadastrada. Cadastre em Clínica → Especialidades e médicos.
            </div>
          )}

          <label className="mdl-campo">
            <span>Data</span>
            <input type="date" value={data} min={hoje} onChange={(e) => mudarData(e.target.value)} />
          </label>

          <div className="mdl-campo">
            <span>Horário</span>
            {horariosDoDia.length === 0 ? (
              diaFechado ? (
                <div className="mdl-dica">{mensagemBloqueio(diaFechado)}</div>
              ) : (
                config.horarios && <div className="mdl-dica">A clínica não atende nesse dia.</div>
              )
            ) : (
              <>
                {renderGrade('Manhã', manha)}
                {renderGrade('Tarde', tarde)}
                {bloqueiosParciais.map((b) => (
                  <div className="mdl-dica" key={b._id || `${b.horaInicio}-${b.horaFim}`}>{mensagemBloqueio(b)}</div>
                ))}
              </>
            )}
          </div>

          {erro && <div className="mdl-erro">{erro}</div>}
        </div>

        <div className="mdl-rodape">
          <button type="button" className="mdl-btn" onClick={onFechar}>Cancelar</button>
          <button type="submit" className="mdl-btn mdl-btn-primario" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Agendar'}
          </button>
        </div>
      </form>

      {cadastrando && (
        <CadastroPaciente
          nomeInicial={busca}
          onCadastrado={aoCadastrar}
          onFechar={() => setCadastrando(false)}
        />
      )}
    </div>
  );
}