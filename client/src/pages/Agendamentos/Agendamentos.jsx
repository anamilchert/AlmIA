import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Bot, Check, X, ChevronLeft, ChevronRight, Trash2, Stethoscope, Lock } from 'lucide-react';
import {
  listarAgendamentos, atualizarStatus, removerAgendamento, obterPacienteDoAgendamento
} from '../../api/agendamentoApi';
import { listarBloqueios, removerBloqueio } from '../../api/bloqueioApi';
import { getClinicConfig } from '../../api/clinicConfigApi';
import { useAuth } from '../../context/AuthContext';
import {
  bloqueiosDoDia, bloqueioDiaInteiro, ehDiaInteiro, formatarPeriodo, descreverHorario
} from '../../utils/bloqueios';
import ModalAgendamento from './ModalAgendamento';
import ModalBloqueio from './ModalBloqueio';
import './Agendamentos.css';

const STATUS_LABEL = {
  pendente: 'Pendente',
  confirmado: 'Confirmado',
  cancelado: 'Cancelado',
  concluido: 'Concluído',
  nao_compareceu: 'Não compareceu'
};

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'pendente', label: 'Pendentes' },
  { id: 'confirmado', label: 'Confirmados' }
];

const DIAS_SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
const NOMES_DIA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function fimDoExpediente(data, horarios) {
  const d = new Date(data);
  const fim = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
  const dia = horarios.find((h) => h.dia === NOMES_DIA[d.getDay()]);
  if (!dia?.ativo || !/^\d{2}:\d{2}$/.test(dia.fechamento || '')) return fim;
  const [hora, minuto] = dia.fechamento.split(':').map(Number);
  fim.setHours(hora, minuto, 0, 0);
  return fim;
}

function podeAtender(agendamento, horarios) {
  if (agendamento.status === 'cancelado') return false;
  const consulta = new Date(agendamento.data);
  const limite = fimDoExpediente(consulta, horarios);
  return new Date() <= (limite > consulta ? limite : consulta);
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function chaveDia(data) {
  const d = new Date(data);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function formatarDia(iso) {
  return new Date(iso).toLocaleDateString('pt-BR', {
    weekday: 'long', day: '2-digit', month: 'long'
  });
}

function formatarHora(iso) {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function descricaoDoDia(doDia, trancado) {
  if (!doDia.length) return undefined;
  const motivo = doDia.find((b) => b.motivo)?.motivo;
  const base = trancado ? 'Agenda trancada' : 'Agenda com horário bloqueado';
  return motivo ? `${base}: ${motivo}` : base;
}

function Calendario({ mes, setMes, agendamentos, diaSelecionado, setDiaSelecionado, bloqueios }) {
  const ano = mes.getFullYear();
  const numMes = mes.getMonth();
  const primeiroDiaSemana = new Date(ano, numMes, 1).getDay();
  const diasNoMes = new Date(ano, numMes + 1, 0).getDate();
  const hoje = chaveDia(new Date());

  const resumo = {};
  agendamentos.forEach((a) => {
    if (a.status === 'cancelado') return;
    const chave = chaveDia(a.data);
    resumo[chave] = resumo[chave] || { total: 0, pendentes: 0 };
    resumo[chave].total += 1;
    if (a.status === 'pendente') resumo[chave].pendentes += 1;
  });

  const celulas = [];
  for (let i = 0; i < primeiroDiaSemana; i++) celulas.push(null);
  for (let d = 1; d <= diasNoMes; d++) celulas.push(d);

  const titulo = mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  function irParaHoje() {
    const agora = new Date();
    setMes(new Date(agora.getFullYear(), agora.getMonth(), 1));
    setDiaSelecionado(chaveDia(agora));
  }

  return (
    <div className="cal">
      <div className="cal-topo">
        <button className="cal-nav" aria-label="Mês anterior"
          onClick={() => setMes(new Date(ano, numMes - 1, 1))}>
          <ChevronLeft size={16} />
        </button>
        <span className="cal-titulo">{titulo}</span>
        <button className="cal-nav" aria-label="Próximo mês"
          onClick={() => setMes(new Date(ano, numMes + 1, 1))}>
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="cal-grade">
        {DIAS_SEMANA.map((d, i) => (
          <div key={i} className="cal-semana">{d}</div>
        ))}
        {celulas.map((d, i) => {
          if (d === null) return <div key={`v${i}`} />;
          const chave = `${ano}-${pad(numMes + 1)}-${pad(d)}`;
          const info = resumo[chave];
          const doDia = bloqueiosDoDia(bloqueios, chave);
          const trancado = doDia.some(ehDiaInteiro);
          const classes = [
            'cal-dia',
            chave === hoje ? 'hoje' : '',
            chave === diaSelecionado ? 'selecionado' : '',
            trancado ? 'bloqueado' : '',
            doDia.length > 0 && !trancado ? 'parcial' : ''
          ].join(' ');
          return (
            <button
              key={chave}
              className={classes}
              title={descricaoDoDia(doDia, trancado)}
              onClick={() => setDiaSelecionado(chave === diaSelecionado ? null : chave)}
            >
              <span>{d}</span>
              {trancado && <Lock size={10} className="cal-cadeado" aria-hidden="true" />}
              {info && (
                <span className={`cal-marca ${info.pendentes > 0 ? 'pendente' : ''}`}>
                  {info.total}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <button className="agenda-btn cal-hoje" onClick={irParaHoje}>Hoje</button>
    </div>
  );
}

export default function Agendamentos() {
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const ehGestor = usuario?.papel === 'gestor';
  const [agendamentos, setAgendamentos] = useState([]);
  const [filtro, setFiltro] = useState('todos');
  const [carregando, setCarregando] = useState(true);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState(null);
  const [mes, setMes] = useState(() => {
    const agora = new Date();
    return new Date(agora.getFullYear(), agora.getMonth(), 1);
  });
  const [diaSelecionado, setDiaSelecionado] = useState(() => chaveDia(new Date()));
  const [excluindoId, setExcluindoId] = useState(null);
  const [horarios, setHorarios] = useState([]);
  const [bloqueios, setBloqueios] = useState([]);
  const [bloqueando, setBloqueando] = useState(false);

  function carregar() {
    setCarregando(true);
    listarAgendamentos()
      .then(setAgendamentos)
      .catch(() => setAgendamentos([]))
      .finally(() => setCarregando(false));
  }

  useEffect(() => {
    carregar();
    getClinicConfig()
      .then((config) => setHorarios(config?.horarios ?? []))
      .catch(() => setHorarios([]));
    listarBloqueios()
      .then(setBloqueios)
      .catch(() => setBloqueios([]));
  }, []);

  async function mudarStatus(id, status) {
    try {
      const atualizado = await atualizarStatus(id, status);
      setAgendamentos((lista) => lista.map((a) => (a._id === id ? atualizado : a)));
    } catch (err) {
      setErro(err.message);
    }
  }

  async function atender(agendamento) {
    setErro(null);
    try {
      const { pacienteId } = await obterPacienteDoAgendamento(agendamento._id);
      navigate(`/pacientes/${pacienteId}?agendamento=${agendamento._id}`);
    } catch (err) {
      setErro(err.message);
    }
  }

  function aoBloquear(novo) {
    setBloqueios((lista) =>
      [...lista, novo].sort((a, b) => a.inicio.localeCompare(b.inicio) || (a.horaInicio || '').localeCompare(b.horaInicio || ''))
    );
    setBloqueando(false);
  }

  async function liberar(id) {
    setErro(null);
    try {
      await removerBloqueio(id);
      setBloqueios((lista) => lista.filter((b) => b._id !== id));
    } catch (err) {
      setErro(err.message);
    }
  }

  async function excluir(id) {
    try {
      await removerAgendamento(id);
      setAgendamentos((lista) => lista.filter((a) => a._id !== id));
    } catch (err) {
      setErro(err.message);
    } finally {
      setExcluindoId(null);
    }
  }

  const bloqueiosSelecionado = diaSelecionado ? bloqueiosDoDia(bloqueios, diaSelecionado) : [];
  const diaTrancado = diaSelecionado ? bloqueioDiaInteiro(bloqueios, diaSelecionado) !== null : false;

  const prefixoMes = `${mes.getFullYear()}-${pad(mes.getMonth() + 1)}`;

  const visiveis = agendamentos.filter((a) => {
    if (filtro !== 'todos' && a.status !== filtro) return false;
    const chave = chaveDia(a.data);
    if (diaSelecionado) return chave === diaSelecionado;
    return chave.startsWith(prefixoMes);
  });

  const porDia = visiveis.reduce((acc, a) => {
    const dia = formatarDia(a.data);
    (acc[dia] = acc[dia] || []).push(a);
    return acc;
  }, {});

  const totalPendentes = agendamentos.filter((a) => a.status === 'pendente').length;

  return (
    <div className="agenda-page">
      <header className="agenda-topbar">
        <span className="agenda-title">Agendamentos</span>
        <div className="agenda-topo-acoes">
          <button className="agenda-btn" onClick={() => setBloqueando(true)}>
            <Lock size={15} strokeWidth={2} />
            Bloquear agenda
          </button>
          <button className="agenda-btn agenda-btn-primary" onClick={() => setCriando(true)}>
            <Plus size={15} strokeWidth={2} />
            Novo agendamento
          </button>
        </div>
      </header>

      {bloqueando && (
        <ModalBloqueio
          dataInicial={diaSelecionado}
          onFechar={() => setBloqueando(false)}
          onSalvo={aoBloquear}
        />
      )}

      {criando && (
        <ModalAgendamento
          dataInicial={diaSelecionado}
          agendamentos={agendamentos}
          bloqueios={bloqueios}
          onFechar={() => setCriando(false)}
          onSalvo={() => { setCriando(false); carregar(); }}
        />
      )}
      {erro && <div className="agenda-erro">{erro}</div>}

      <div className="agenda-filtros">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            className={`agenda-filtro ${filtro === f.id ? 'ativo' : ''}`}
            onClick={() => setFiltro(f.id)}
          >
            {f.label}
            {f.id === 'pendente' && totalPendentes > 0 && (
              <span className="agenda-contador">{totalPendentes}</span>
            )}
          </button>
        ))}
      </div>

      <div className="agenda-corpo">
        <Calendario
          mes={mes}
          setMes={setMes}
          agendamentos={agendamentos}
          diaSelecionado={diaSelecionado}
          setDiaSelecionado={setDiaSelecionado}
          bloqueios={bloqueios}
        />

        <div className={`agenda-lista ${diaTrancado ? 'travada' : ''}`}>
          {bloqueiosSelecionado.map((b) => {
            const inteiro = ehDiaInteiro(b);
            return (
              <div key={b._id} className={`agenda-bloqueio ${inteiro ? 'trancada' : ''}`} role="status">
                <Lock size={inteiro ? 20 : 16} />
                <div className="agenda-bloqueio-texto">
                  <strong>
                    {inteiro
                      ? b.inicio === b.fim ? 'Agenda trancada neste dia' : `Agenda trancada de ${formatarPeriodo(b)}`
                      : `Horário bloqueado ${descreverHorario(b)}`}
                  </strong>
                  {!inteiro && b.inicio !== b.fim && <span> ({formatarPeriodo(b)})</span>}
                  {b.motivo && <span> — {b.motivo}</span>}
                </div>
                <button className="agenda-liberar" onClick={() => liberar(b._id)}
                  aria-label={`Liberar bloqueio de ${formatarPeriodo(b)} ${descreverHorario(b)}`}>
                  {inteiro ? 'Destravar' : 'Liberar'}
                </button>
              </div>
            );
          })}
          {carregando && <p className="agenda-vazio">Carregando...</p>}
          {!carregando && visiveis.length === 0 && !diaTrancado && (
            <p className="agenda-vazio">Nenhum agendamento encontrado.</p>
          )}
          {Object.entries(porDia).map(([dia, itens]) => (
            <section key={dia} className="agenda-dia">
              <h3 className="agenda-dia-titulo">{dia}</h3>
              {itens.map((a) => (
                <div key={a._id} className="agenda-item">
                  <div className="agenda-hora">{formatarHora(a.data)}</div>
                  <div className="agenda-info">
                    <div className="agenda-nome">
                      {a.nome}
                      {a.origem === 'ia' && (
                        <span className="agenda-tag-ia"><Bot size={11} /> IA</span>
                      )}
                    </div>
                    <div className="agenda-sub">
                      {a.especialidade}{a.medico ? ` · ${a.medico}` : ''}
                      {a.telefone ? ` · ${a.telefone}` : ''}
                    </div>
                  </div>
                                   <span className={`agenda-status status-${a.status}`}>
                    {STATUS_LABEL[a.status] || a.status}
                  </span>

                  {ehGestor && podeAtender(a, horarios) && (
                    <button className="agenda-atender" onClick={() => atender(a)}
                      aria-label={`Atender ${a.nome}`}>
                      <Stethoscope size={14} /> Atender
                    </button>
                  )}

                  {a.status === 'pendente' && (
                    <div className="agenda-acoes">
                      <button className="agenda-icone ok" aria-label="Confirmar"
                        onClick={() => mudarStatus(a._id, 'confirmado')}>
                        <Check size={15} />
                      </button>
                      <button className="agenda-icone no" aria-label="Cancelar"
                        onClick={() => mudarStatus(a._id, 'cancelado')}>
                        <X size={15} />
                      </button>
                    </div>
                  )}

                  {excluindoId === a._id ? (
                    <div className="agenda-confirma">
                      <span>Excluir?</span>
                      <button className="agenda-sim" onClick={() => excluir(a._id)}>Sim</button>
                      <button className="agenda-nao" onClick={() => setExcluindoId(null)}>Não</button>
                    </div>
                  ) : (
                    <button className="agenda-icone lixo" aria-label="Excluir agendamento"
                      onClick={() => setExcluindoId(a._id)}>
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}