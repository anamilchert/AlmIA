import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Calendar, Phone, Mail, MapPin, IdCard, Building2,
  FileCheck, CalendarCheck, UserPlus, UserCheck, Stethoscope, MessagesSquare,
  CalendarX, XCircle, Pencil, Check, X
} from 'lucide-react';
import { obterPaciente, atualizarPaciente } from '../../api/pacienteApi';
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

export default function HistoricoPaciente() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [dados, setDados] = useState(null);
  const [aba, setAba] = useState('timeline');
  const [carregando, setCarregando] = useState(true);
  const [editandoEndereco, setEditandoEndereco] = useState(false);
  const [enderecoRascunho, setEnderecoRascunho] = useState('');
  const [salvandoEndereco, setSalvandoEndereco] = useState(false);
  const [erroEndereco, setErroEndereco] = useState(null);

  useEffect(() => {
    setCarregando(true);
    obterPaciente(id)
      .then(setDados)
      .catch(() => setDados(null))
      .finally(() => setCarregando(false));
  }, [id]);

  function iniciarEdicaoEndereco() {
    setEnderecoRascunho(dados.paciente.endereco || '');
    setErroEndereco(null);
    setEditandoEndereco(true);
  }

  async function salvarEndereco() {
    setSalvandoEndereco(true);
    setErroEndereco(null);
    try {
      const atualizado = await atualizarPaciente(id, { endereco: enderecoRascunho });
      setDados((d) => ({ ...d, paciente: { ...d.paciente, endereco: atualizado.endereco } }));
      setEditandoEndereco(false);
    } catch (err) {
      setErroEndereco(err.message);
    } finally {
      setSalvandoEndereco(false);
    }
  }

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
            <div className="ps-title">Dados pessoais</div>
            {paciente.dataNascimento && (
              <div className="ps-row"><Calendar size={14} /><span>Nascimento</span>
                <strong>{new Date(paciente.dataNascimento).toLocaleDateString('pt-BR')}{idade !== null ? ` (${idade} anos)` : ''}</strong>
              </div>
            )}
            {paciente.telefone && (
              <div className="ps-row"><Phone size={14} /><span>Telefone</span><strong>{paciente.telefone}</strong></div>
            )}
            {paciente.email && (
              <div className="ps-row"><Mail size={14} /><span>E-mail</span><strong>{paciente.email}</strong></div>
            )}
            {paciente.cidade && (
              <div className="ps-row"><MapPin size={14} /><span>Cidade</span><strong>{paciente.cidade}</strong></div>
            )}
            <div className="ps-row ps-endereco">
              <MapPin size={14} /><span>Endereço</span>
              {editandoEndereco ? (
                <div className="ps-edit">
                  <input
                    value={enderecoRascunho}
                    maxLength={300}
                    autoFocus
                    aria-label="Endereço do paciente"
                    placeholder="Rua, número, bairro, cidade"
                    onChange={(e) => setEnderecoRascunho(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && salvarEndereco()}
                  />
                  <button type="button" onClick={salvarEndereco} disabled={salvandoEndereco} aria-label="Salvar endereço">
                    <Check size={14} />
                  </button>
                  <button type="button" onClick={() => setEditandoEndereco(false)} aria-label="Cancelar edição">
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <>
                  <strong>{paciente.endereco || 'Não cadastrado'}</strong>
                  <button type="button" className="ps-lapis" onClick={iniciarEdicaoEndereco} aria-label="Editar endereço">
                    <Pencil size={12} />
                  </button>
                </>
              )}
            </div>
            {erroEndereco && <div className="ps-erro">{erroEndereco}</div>}
            {paciente.cpf && (
              <div className="ps-row"><IdCard size={14} /><span>CPF</span><strong>{paciente.cpf}</strong></div>
            )}
          </div>

          {paciente.planoSaude?.operadora && (
            <div className="perfil-section">
              <div className="ps-title">Plano de saúde</div>
              <div className="ps-row"><Building2 size={14} /><span>Operadora</span><strong>{paciente.planoSaude.operadora}</strong></div>
              {paciente.planoSaude.carteirinha && (
                <div className="ps-row"><FileCheck size={14} /><span>Carteirinha</span><strong>{paciente.planoSaude.carteirinha}</strong></div>
              )}
              {paciente.planoSaude.validade && (
                <div className="ps-row"><CalendarCheck size={14} /><span>Validade</span><strong>{paciente.planoSaude.validade}</strong></div>
              )}
            </div>
          )}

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