import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Calendar, Phone, Mail, MapPin, IdCard, Building2,
  FileCheck, CalendarCheck, UserPlus, UserCheck, Stethoscope, MessagesSquare,
  CalendarX, XCircle, Pencil
} from 'lucide-react';
import { obterPaciente } from '../../api/pacienteApi';
import { enderecoVazio, linhasEndereco } from '../../utils/endereco';
import ModalEditarPaciente from './ModalEditarPaciente';
import './HistoricoPaciente.css';

const ICONE_EVENTO = {
  cadastro: <UserPlus size={14} />,
  consulta_agendada: <Calendar size={14} />,
  consulta_realizada: <Stethoscope size={14} />,
  consulta_a_remarcar: <CalendarX size={14} />,
  consulta_nao_compareceu: <XCircle size={14} />,
  consulta_cancelada: <XCircle size={14} />,
  conversa_ia: <MessagesSquare size={14} />,
  conversa_humano: <UserCheck size={14} />
};

const COR_EVENTO = {
  cadastro: 'blue',
  consulta_agendada: 'blue',
  consulta_realizada: 'green',
  consulta_a_remarcar: 'amber',
  consulta_nao_compareceu: 'gray',
  consulta_cancelada: 'red',
  conversa_ia: 'green',
  conversa_humano: 'amber'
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
  const [aba, setAba] = useState('timeline');
  const [carregando, setCarregando] = useState(true);
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    setCarregando(true);
    obterPaciente(id)
      .then(setDados)
      .catch(() => setDados(null))
      .finally(() => setCarregando(false));
  }, [id]);

  if (carregando) return <div className="historico-loading">Carregando...</div>;
  if (!dados) return <div className="historico-loading">Paciente não encontrado.</div>;

  const { paciente, timeline, stats } = dados;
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
          <div className="tabs">
            <div className={`tab ${aba === 'timeline' ? 'on' : ''}`} onClick={() => setAba('timeline')}>Linha do tempo</div>
            <div className={`tab ${aba === 'agendamentos' ? 'on' : ''}`} onClick={() => setAba('agendamentos')}>Agendamentos</div>
          </div>

          {aba === 'timeline' && (
            <div className="sec-card">
              <div className="sec-head">
                <span className="sec-title">Linha do tempo — interações</span>
                <span className="sec-count">{timeline.length} eventos</span>
              </div>
              <div className="timeline">
                {timeline.map((ev, i) => (
                  <div className="tl-item" key={i}>
                    <div className="tl-left">
                      <div className={`tl-dot tl-${COR_EVENTO[ev.tipo]}`}>{ICONE_EVENTO[ev.tipo]}</div>
                      {i < timeline.length - 1 && <div className="tl-line" />}
                    </div>
                    <div className="tl-body">
                      <div className="tl-header">
                        <span className="tl-titulo">{ev.titulo}</span>
                        <span className="tl-data">{new Date(ev.data).toLocaleString('pt-BR')}</span>
                      </div>
                      {ev.detalhe && <div className="tl-detalhe">{ev.detalhe}</div>}
                      {ev.tags?.length > 0 && (
                        <div className="tl-tags">
                          {ev.tags.map((t, j) => <span className="tl-tag" key={j}>{t}</span>)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {aba === 'agendamentos' && (
            <div className="sec-card">
              <div className="sec-head">
                <span className="sec-title">Agendamentos</span>
                <span className="sec-count">{paciente.consultas.length} registros</span>
              </div>
              <table className="conv-table">
                <thead>
                  <tr><th>Data</th><th>Especialidade</th><th>Médico</th><th>Status</th><th>Convênio</th></tr>
                </thead>
                <tbody>
                  {paciente.consultas.map((c, i) => (
                    <tr key={i}>
                      <td>{new Date(c.data).toLocaleString('pt-BR')}</td>
                      <td>{c.especialidade}</td>
                      <td>{c.medico || '—'}</td>
                      <td><span className={`status-pill status-${c.status}`}>{c.status.replace('_', ' ')}</span></td>
                      <td>{c.convenio || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}