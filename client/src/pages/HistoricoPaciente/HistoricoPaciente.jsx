import { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Calendar, Phone, Mail, MapPin, IdCard, Building2,
  FileCheck, CalendarCheck, UserPlus, UserCheck, Stethoscope, MessagesSquare,
  CalendarX, XCircle, Pencil, NotebookPen, Plus, FileText
} from 'lucide-react';
import { obterPaciente } from '../../api/pacienteApi';
import { enderecoVazio, linhasEndereco } from '../../utils/endereco';
import ModalEditarPaciente from './ModalEditarPaciente';
import NovaAnotacao from './NovaAnotacao';
import GravadorConsulta from './GravadorConsulta';
import AnotacaoCard from './AnotacaoCard';
import ModalReceita from '../Receituario/ModalReceita';
import VisualizarReceita from '../Receituario/VisualizarReceita';
import ModalAtestado from '../Atestados/ModalAtestado';
import VisualizarAtestado from '../Atestados/VisualizarAtestado';
import { criarAnotacao, atualizarAnotacao, removerAnotacao } from '../../api/anotacaoApi';
import { useAuth } from '../../context/AuthContext';
import './HistoricoPaciente.css';

const ICONE_EVENTO = {
  cadastro: <UserPlus size={14} />,
  consulta_agendada: <Calendar size={14} />,
  consulta_realizada: <Stethoscope size={14} />,
  consulta_a_remarcar: <CalendarX size={14} />,
  consulta_nao_compareceu: <XCircle size={14} />,
  consulta_cancelada: <XCircle size={14} />,
  conversa_ia: <MessagesSquare size={14} />,
  conversa_humano: <UserCheck size={14} />,
  anotacao: <NotebookPen size={14} />,
  receita: <FileText size={14} />,
  atestado: <FileCheck size={14} />
};

const COR_EVENTO = {
  cadastro: 'blue',
  consulta_agendada: 'blue',
  consulta_realizada: 'green',
  consulta_a_remarcar: 'amber',
  consulta_nao_compareceu: 'gray',
  consulta_cancelada: 'red',
  conversa_ia: 'green',
  conversa_humano: 'amber',
  anotacao: 'blue',
  receita: 'green',
  atestado: 'green'
};

function calcularIdade(dataNascimento) {
  if (!dataNascimento) return null;

  const hoje = new Date();
  const nascimento = new Date(dataNascimento);

  let idade = hoje.getFullYear() - nascimento.getFullYear();
  const aindaNaoFezAniversario =
    hoje.getMonth() < nascimento.getMonth() ||
    (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() < nascimento.getDate());

  if (aindaNaoFezAniversario) idade--;

  return idade;
}

function Linha({ icone, rotulo, children }) {
  return (
    <div className="ps-row">
      <span className="ps-ico">{icone}</span>
      <span className="ps-label">{rotulo}</span>
      <div className="ps-valor">{children || <span className="ps-vazio">Não informado</span>}</div>
    </div>
  );
}

export default function HistoricoPaciente() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [editando, setEditando] = useState(false);
  const [searchParams] = useSearchParams();
  const agendamentoId = searchParams.get('agendamento');
  const { usuario } = useAuth();
  const ehGestor = usuario?.papel === 'gestor';
  const [criandoAnotacao, setCriandoAnotacao] = useState(Boolean(agendamentoId) && ehGestor);
  const [rascunhoIA, setRascunhoIA] = useState(null);
  const [receitaPara, setReceitaPara] = useState(null);
  const [receitaAberta, setReceitaAberta] = useState(null);
  const [atestadoPara, setAtestadoPara] = useState(null);
  const [atestadoAberto, setAtestadoAberto] = useState(null);

  useEffect(() => {
    setCarregando(true);
    obterPaciente(id, agendamentoId)
      .then(setDados)
      .catch(() => setDados(null))
      .finally(() => setCarregando(false));
  }, [id, agendamentoId]);

  function recarregar() {
    return obterPaciente(id, agendamentoId).then(setDados);
  }

  async function salvarAnotacao(texto) {
    await criarAnotacao({ pacienteId: id, agendamentoId: agendamentoId || undefined, texto });
    await recarregar();
    setRascunhoIA(null);
    setCriandoAnotacao(false);
  }

  function aoResumir(texto) {
    setRascunhoIA({ id: Date.now(), texto });
    setCriandoAnotacao(true);
  }

  function cancelarAnotacao() {
    setRascunhoIA(null);
    setCriandoAnotacao(false);
  }

  async function editarAnotacao(anotacaoId, texto) {
    await atualizarAnotacao(anotacaoId, texto);
    await recarregar();
  }

  async function excluirAnotacao(anotacaoId) {
    await removerAnotacao(anotacaoId);
    await recarregar();
  }

  async function aoEmitirReceita(nova) {
    setReceitaPara(null);
    await recarregar().catch(() => null);
    setReceitaAberta(nova);
  }

  async function aoEmitirAtestado(novo) {
    setAtestadoPara(null);
    await recarregar().catch(() => null);
    setAtestadoAberto(novo);
  }

  if (carregando) return <div className="historico-loading">Carregando...</div>;
  if (!dados) return <div className="historico-loading">Paciente não encontrado.</div>;

  const { paciente, timeline, stats, agendamento } = dados;
  const anotacaoDaConsulta = agendamentoId
    ? timeline.find((ev) => ev.tipo === 'anotacao' && ev.agendamentoId === agendamentoId)
    : null;

  function emitirNoAtendimento(abrir) {
    abrir({ id: anotacaoDaConsulta?.id || null, medico: agendamento?.medico || '' });
  }
  const iniciais = paciente.nome.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase();
  const idade = calcularIdade(paciente.dataNascimento);

  return (
    <div className="historico-page">
      <header className="historico-topbar">
        <div className="breadcrumb">
          <span className="bread-link" onClick={() => navigate('/pacientes')}>Pacientes</span>
          <span className="bread-sep">/</span>
          <span className="bread-cur">{paciente.nome}</span>
        </div>
      </header>

      <div className="historico-body">

        {/* PERFIL */}
        <aside className="perfil-col">
          <div className="perfil-hero">
            <div className="p-avatar">{iniciais}</div>
            <div>
              <div className="p-nome">{paciente.nome}</div>
              <div className="p-sub">
                Paciente desde {new Date(paciente.dataCadastro).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
              </div>
            </div>
            {paciente.planoSaude?.operadora && (
              <span className="pbadge pb-blue">{paciente.planoSaude.operadora}</span>
            )}
          </div>

          <div className="perfil-section">
            <div className="ps-head">
              <div className="ps-title">Dados pessoais</div>
              <button type="button" className="ps-editar" onClick={() => setEditando(true)} aria-label="Editar dados do paciente">
                <Pencil size={13} /> Editar
              </button>
            </div>
            <Linha icone={<Calendar size={16} />} rotulo="Nascimento">
              {paciente.dataNascimento &&
                `${new Date(paciente.dataNascimento).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}${idade !== null ? ` (${idade} anos)` : ''}`}
            </Linha>
            <Linha icone={<Phone size={16} />} rotulo="Telefone">{paciente.telefone}</Linha>
            <Linha icone={<Mail size={16} />} rotulo="E-mail">{paciente.email}</Linha>
            <Linha icone={<IdCard size={16} />} rotulo="CPF">{paciente.cpf}</Linha>
            <Linha icone={<MapPin size={16} />} rotulo="Endereço">
              {!enderecoVazio(paciente.endereco)
                ? linhasEndereco(paciente.endereco).map((linha, i) => <div key={i}>{linha}</div>)
                : paciente.cidade}
            </Linha>
          </div>

          <div className="perfil-section">
            <div className="ps-head">
              <div className="ps-title">Plano de saúde</div>
            </div>
            <Linha icone={<Building2 size={16} />} rotulo="Operadora">{paciente.planoSaude?.operadora}</Linha>
            <Linha icone={<FileCheck size={16} />} rotulo="Carteirinha">{paciente.planoSaude?.carteirinha}</Linha>
            <Linha icone={<CalendarCheck size={16} />} rotulo="Validade">{paciente.planoSaude?.validade}</Linha>
          </div>

          <div className="stats-grid">
            <div className="stat-box"><div className="stat-n">{stats.consultas}</div><div className="stat-l">Consultas</div></div>
            <div className="stat-box"><div className="stat-n">{stats.especialidades}</div><div className="stat-l">Especialidades</div></div>
          </div>

          {paciente.observacoesInternas && (
            <div className="perfil-section">
              <div className="ps-title">Observações internas</div>
              <div className="obs-box">{paciente.observacoesInternas}</div>
            </div>
          )}
        </aside>

        {editando && (
          <ModalEditarPaciente
            paciente={paciente}
            onFechar={() => setEditando(false)}
            onSalvo={(atualizado) => {
              setDados((d) => ({ ...d, paciente: atualizado }));
              setEditando(false);
            }}
          />
        )}

        {/* CONTEÚDO */}
        <main className="historico-main">
          {agendamentoId && ehGestor && (
            <div className="an-banner">
              <span>
                Você abriu este paciente pela agenda. As anotações novas ficam ligadas a essa consulta.
              </span>
              <span className="an-banner-acoes">
                <button type="button" className="an-banner-btn" onClick={() => emitirNoAtendimento(setAtestadoPara)}>
                  <FileCheck size={14} /> Emitir atestado
                </button>
                <button type="button" className="an-banner-btn" onClick={() => emitirNoAtendimento(setReceitaPara)}>
                  <FileText size={14} /> Emitir receita
                </button>
              </span>
            </div>
          )}

          {agendamentoId && ehGestor && <GravadorConsulta onResumo={aoResumir} />}

          <div className="sec-card">
            <div className="sec-head">
              <span className="sec-title">Linha do tempo — interações</span>
              <span className="sec-head-dir">
                <span className="sec-count">{timeline.length} eventos</span>
                {ehGestor && !criandoAnotacao && (
                  <button type="button" className="an-nova-btn" onClick={() => setCriandoAnotacao(true)}>
                    <Plus size={14} /> Nova anotação
                  </button>
                )}
              </span>
            </div>

            {criandoAnotacao && (
              <NovaAnotacao
                doAgendamento={Boolean(agendamentoId)}
                rascunhoIA={rascunhoIA}
                onSalvar={salvarAnotacao}
                onCancelar={cancelarAnotacao}
              />
            )}

            <div className="timeline">
              {timeline.map((ev, i) => (
                <div className="tl-item" key={ev.id || i}>
                  <div className="tl-left">
                    <div className={`tl-dot tl-${COR_EVENTO[ev.tipo]}`}>{ICONE_EVENTO[ev.tipo]}</div>
                    {i < timeline.length - 1 && <div className="tl-line" />}
                  </div>
                  <div className="tl-body">
                    <div className="tl-header">
                      <span className="tl-titulo">{ev.titulo}</span>
                      <span className="tl-data">{new Date(ev.data).toLocaleString('pt-BR')}</span>
                    </div>

                    {ev.tipo === 'anotacao' ? (
                      <AnotacaoCard
                        evento={ev}
                        ehGestor={ehGestor}
                        ehAutor={String(ev.autorId) === String(usuario?.id)}
                        onEditar={editarAnotacao}
                        onExcluir={excluirAnotacao}
                        onAdicionarReceita={(anotacao) => setReceitaPara(anotacao)}
                        onVerReceita={setReceitaAberta}
                        onAdicionarAtestado={(anotacao) => setAtestadoPara(anotacao)}
                        onVerAtestado={setAtestadoAberto}
                      />
                    ) : (
                      <>
                        {ev.detalhe && <div className="tl-detalhe">{ev.detalhe}</div>}
                        {ev.tags?.length > 0 && (
                          <div className="tl-tags">
                            {ev.tags.map((t, j) => <span className="tl-tag" key={j}>{t}</span>)}
                          </div>
                        )}
                        {ev.tipo === 'atestado' && (
                          <button type="button" className="an-link" onClick={() => setAtestadoAberto(ev.atestado)}>
                            <FileCheck size={13} /> Ver atestado
                          </button>
                        )}
                        {ev.tipo === 'receita' && (
                          <button type="button" className="an-link" onClick={() => setReceitaAberta(ev.receita)}>
                            <FileText size={13} /> Ver receita
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {receitaPara && (
            <ModalReceita
              pacienteInicial={paciente}
              anotacaoId={receitaPara.id}
              medicoInicial={receitaPara.medico}
              onFechar={() => setReceitaPara(null)}
              onSalvo={aoEmitirReceita}
            />
          )}
          {atestadoPara && (
            <ModalAtestado
              pacienteInicial={paciente}
              anotacaoId={atestadoPara.id}
              medicoInicial={atestadoPara.medico}
              onFechar={() => setAtestadoPara(null)}
              onSalvo={aoEmitirAtestado}
            />
          )}
          {atestadoAberto && (
            <VisualizarAtestado atestado={atestadoAberto} onFechar={() => setAtestadoAberto(null)} />
          )}
          {receitaAberta && (
            <VisualizarReceita receita={receitaAberta} onFechar={() => setReceitaAberta(null)} />
          )}
        </main>
      </div>
    </div>
  );
}