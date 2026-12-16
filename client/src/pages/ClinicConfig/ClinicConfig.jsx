import { useState, useEffect } from 'react';
import {
  Building2, Clock, IdCard, FileText, MessageCircle,
  Save, Plus, X, Trash2, CheckCircle2, Stethoscope, Copy, CalendarOff,
} from 'lucide-react';
import { getClinicConfig, saveClinicConfig } from '../../api/clinicConfigApi';
import { formatarPeriodo } from '../../utils/bloqueios';
import './ClinicConfig.css';

const SECOES = [
  { id: 'dados', label: 'Dados gerais', icon: Building2 },
  { id: 'horarios', label: 'Horários', icon: Clock },
  { id: 'convenios', label: 'Convênios', icon: IdCard },
  { id: 'exames', label: 'Preparo de exames', icon: FileText },
  { id: 'bot', label: 'Mensagens do bot', icon: MessageCircle },
  { id: 'equipe', label: 'Especialidades e médicos', icon: Stethoscope },
];

function erroHorario(h) {
  if (!h.ativo) return '';
  if (!h.abertura || !h.fechamento || h.fechamento <= h.abertura) {
    return 'O fechamento precisa ser depois da abertura';
  }
  const intervalos = h.intervalos ?? [];
  for (const it of intervalos) {
    if (!it.inicio || !it.fim || it.fim <= it.inicio) return 'Intervalo inválido';
    if (it.inicio < h.abertura || it.fim > h.fechamento) return 'Intervalo fora do expediente';
  }
  const ordenados = [...intervalos].sort((a, b) => a.inicio.localeCompare(b.inicio));
  for (let k = 1; k < ordenados.length; k++) {
    if (ordenados[k].inicio < ordenados[k - 1].fim) return 'Intervalos sobrepostos';
  }
  return '';
}

export default function ClinicConfig() {
  const [secaoAtiva, setSecaoAtiva] = useState('dados');
  const [config, setConfig] = useState(null);
  const [novoConvenio, setNovoConvenio] = useState('');
  const [novoBloqueio, setNovoBloqueio] = useState({ inicio: '', fim: '', motivo: '' });
  const [erroBloqueio, setErroBloqueio] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [statusSalvo, setStatusSalvo] = useState(false);
  const [erro, setErro] = useState(null);
  const [novaEspecialidade, setNovaEspecialidade] = useState('');
  const [novoMedico, setNovoMedico] = useState({ nome: '', especialidade: '', crm: '', valorConsulta: '', informacoesExtras: '' });

  useEffect(() => {
    getClinicConfig()
      .then((data) => setConfig(data))
      .catch((err) => setErro(err.message))
      .finally(() => setCarregando(false));
  }, []);

  function atualizarDadosGerais(campo, valor) {
    setConfig((prev) => ({
      ...prev,
      dadosGerais: { ...prev.dadosGerais, [campo]: valor },
    }));
  }

  function atualizarHorario(index, campo, valor) {
    setConfig((prev) => {
      const horarios = [...prev.horarios];
      horarios[index] = { ...horarios[index], [campo]: valor };
      return { ...prev, horarios };
    });
  }

  function alternarDia(index) {
    setConfig((prev) => {
      const horarios = [...prev.horarios];
      const atual = horarios[index];
      const ativo = !atual.ativo;
      horarios[index] = {
        ...atual,
        ativo,
        abertura: ativo && !atual.abertura ? '08:00' : atual.abertura,
        fechamento: ativo && !atual.fechamento ? '17:00' : atual.fechamento,
      };
      return { ...prev, horarios };
    });
  }

  function adicionarIntervalo(index) {
    setConfig((prev) => {
      const horarios = [...prev.horarios];
      const atual = horarios[index];
      horarios[index] = {
        ...atual,
        intervalos: [...(atual.intervalos ?? []), { inicio: '12:00', fim: '13:00' }],
      };
      return { ...prev, horarios };
    });
  }

  function atualizarIntervalo(index, pos, campo, valor) {
    setConfig((prev) => {
      const horarios = [...prev.horarios];
      const intervalos = (horarios[index].intervalos ?? []).map((it, i) =>
        i === pos ? { ...it, [campo]: valor } : it
      );
      horarios[index] = { ...horarios[index], intervalos };
      return { ...prev, horarios };
    });
  }

  function removerIntervalo(index, pos) {
    setConfig((prev) => {
      const horarios = [...prev.horarios];
      const intervalos = (horarios[index].intervalos ?? []).filter((_, i) => i !== pos);
      horarios[index] = { ...horarios[index], intervalos };
      return { ...prev, horarios };
    });
  }

  function copiarSegunda() {
    setConfig((prev) => {
      const base = prev.horarios[0];
      const horarios = prev.horarios.map((h, i) =>
        i > 0 && i < 5
          ? {
              ...h,
              ativo: base.ativo,
              abertura: base.abertura,
              fechamento: base.fechamento,
              intervalos: (base.intervalos ?? []).map((it) => ({ ...it })),
            }
          : h
      );
      return { ...prev, horarios };
    });
  }

  function adicionarConvenio() {
    const valor = novoConvenio.trim();
    if (!valor) return;
    setConfig((prev) => {
      if (prev.convenios.includes(valor)) return prev;
      return { ...prev, convenios: [...prev.convenios, valor] };
    });
    setNovoConvenio('');
  }

  function adicionarBloqueio() {
    const inicio = novoBloqueio.inicio;
    const fim = novoBloqueio.fim || inicio;
    if (!inicio) return setErroBloqueio('Escolha a data inicial.');
    if (fim < inicio) return setErroBloqueio('A data final não pode ser antes da inicial.');
    setErroBloqueio('');
    setConfig((prev) => ({
      ...prev,
      bloqueios: [...(prev.bloqueios ?? []), { inicio, fim, motivo: novoBloqueio.motivo.trim() }]
        .sort((a, b) => a.inicio.localeCompare(b.inicio)),
    }));
    setNovoBloqueio({ inicio: '', fim: '', motivo: '' });
  }

  function removerBloqueio(index) {
    setConfig((prev) => ({
      ...prev,
      bloqueios: (prev.bloqueios ?? []).filter((_, i) => i !== index),
    }));
  }

  function removerConvenio(index) {
    setConfig((prev) => ({
      ...prev,
      convenios: prev.convenios.filter((_, i) => i !== index),
    }));
  }

  function adicionarEspecialidade() {
    const valor = novaEspecialidade.trim();
    if (!valor) return;
    setConfig((prev) => {
      const lista = prev.listaEspecialidades ?? [];
      if (lista.includes(valor)) return prev;
      return { ...prev, listaEspecialidades: [...lista, valor] };
    });
    setNovaEspecialidade('');
  }

  function removerEspecialidade(index) {
    setConfig((prev) => ({
      ...prev,
      listaEspecialidades: (prev.listaEspecialidades ?? []).filter((_, i) => i !== index),
    }));
  }

  function lerValor(texto) {
    const numero = parseFloat(String(texto).replace(',', '.'));
    return Number.isFinite(numero) && numero >= 0 ? numero : null;
  }

  function adicionarMedico() {
    const nome = novoMedico.nome.trim();
    if (!nome) return;
    const valorConsulta = lerValor(novoMedico.valorConsulta);
    setConfig((prev) => {
      const lista = prev.medicos ?? [];
      const existe = lista.some(
        (m) => m.nome === nome && m.especialidade === novoMedico.especialidade
      );
      if (existe) return prev;
      return {
        ...prev,
        medicos: [
          ...lista,
          {
            nome,
            especialidade: novoMedico.especialidade,
            crm: novoMedico.crm.trim(),
            valorConsulta,
            informacoesExtras: novoMedico.informacoesExtras.trim(),
          },
        ],
      };
    });
    setNovoMedico({
      nome: '',
      especialidade: novoMedico.especialidade,
      crm: '',
      valorConsulta: '',
      informacoesExtras: '',
    });
  }

  function removerMedico(index) {
    setConfig((prev) => ({
      ...prev,
      medicos: (prev.medicos ?? []).filter((_, i) => i !== index),
    }));
  }

  function atualizarValorMedico(index, texto) {
    setConfig((prev) => ({
      ...prev,
      medicos: (prev.medicos ?? []).map((m, i) =>
        i === index ? { ...m, valorConsulta: lerValor(texto) } : m
      ),
    }));
  }

  function atualizarCrmMedico(index, texto) {
    setConfig((prev) => ({
      ...prev,
      medicos: (prev.medicos ?? []).map((m, i) =>
        i === index ? { ...m, crm: texto } : m
      ),
    }));
  }

  function atualizarInfoMedico(index, texto) {
    setConfig((prev) => ({
      ...prev,
      medicos: (prev.medicos ?? []).map((m, i) =>
        i === index ? { ...m, informacoesExtras: texto } : m
      ),
    }));
  }

  function atualizarExame(index, campo, valor) {
    setConfig((prev) => {
      const preparoExames = [...prev.preparoExames];
      preparoExames[index] = { ...preparoExames[index], [campo]: valor };
      return { ...prev, preparoExames };
    });
  }

  function adicionarExame() {
    setConfig((prev) => ({
      ...prev,
      preparoExames: [...prev.preparoExames, { nome: 'Novo exame', instrucoes: '' }],
    }));
  }

  function removerExame(index) {
    setConfig((prev) => ({
      ...prev,
      preparoExames: prev.preparoExames.filter((_, i) => i !== index),
    }));
  }

  function atualizarMensagemBot(campo, valor) {
    setConfig((prev) => ({
      ...prev,
      mensagensBot: { ...prev.mensagensBot, [campo]: valor },
    }));
  }

  async function handleSalvar() {
    const invalido = config.horarios.find((h) => erroHorario(h));
    if (invalido) {
      setErro(`${invalido.dia}: ${erroHorario(invalido)}`);
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const atualizado = await saveClinicConfig(config);
      setConfig(atualizado);
      setStatusSalvo(true);
      setTimeout(() => setStatusSalvo(false), 3000);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) return <div className="cfg-loading">Carregando configurações...</div>;
  if (!config) return <div className="cfg-loading">Não foi possível carregar as configurações.</div>;

  return (
    <div className="cfg-page">
      <div className="cfg-topbar">
        <span className="cfg-topbar-title">Configurações da clínica</span>
        <span className={`save-status ${statusSalvo ? 'visible' : ''}`}>
          <CheckCircle2 size={15} strokeWidth={2} />
          Salvo
        </span>
        <button className="btn btn-primary" onClick={handleSalvar} disabled={salvando}>
          <Save size={15} strokeWidth={2} />
          {salvando ? 'Salvando...' : 'Salvar alterações'}
        </button>
      </div>

      {erro && <div className="cfg-erro">{erro}</div>}

      <div className="cfg-body">
        <nav className="page-nav">
          {SECOES.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.id}
                className={`page-nav-item ${secaoAtiva === s.id ? 'active' : ''}`}
                onClick={() => setSecaoAtiva(s.id)}
              >
                <Icon size={16} strokeWidth={1.8} />
                {s.label}
              </div>
            );
          })}
        </nav>

        <div className="page-content">
          <div className="page-content-inner">
            {secaoAtiva === 'dados' && (
              <section className="cfg-card">
                <header className="cfg-card-header">
                  <div className="cfg-card-title">Dados gerais</div>
                  <div className="cfg-card-sub">Informações básicas exibidas ao paciente</div>
                </header>
                <div className="cfg-card-body form-grid">
                  <div className="field form-full">
                    <label>Nome da clínica</label>
                    <input
                      type="text"
                      value={config.dadosGerais.nomeClinica}
                      onChange={(e) => atualizarDadosGerais('nomeClinica', e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>Telefone principal</label>
                    <input
                      type="text"
                      value={config.dadosGerais.telefonePrincipal}
                      onChange={(e) => atualizarDadosGerais('telefonePrincipal', e.target.value)}
                    />
                  </div>
                  <div className="field form-full">
                    <label>Endereço completo</label>
                    <input
                      type="text"
                      value={config.dadosGerais.endereco}
                      onChange={(e) => atualizarDadosGerais('endereco', e.target.value)}
                    />
                  </div>
                </div>
              </section>
            )}

            {secaoAtiva === 'horarios' && (
              <section className="cfg-card">
                <header className="cfg-card-header">
                  <div className="cfg-card-title">Horários de funcionamento</div>
                  <div className="cfg-card-sub">Ative os dias, defina o expediente e adicione intervalos, como o almoço</div>
                </header>
                <div className="cfg-card-body">
                  <div className="horario-lista">
                    {config.horarios.map((h, i) => {
                      const erroDia = erroHorario(h);
                      return (
                        <div
                          className={`dia-row ${h.ativo ? '' : 'off'} ${erroDia ? 'erro' : ''}`}
                          key={h.dia}
                        >
                          <div className="dia-head">
                            <button
                              className={`dia-toggle ${h.ativo ? 'on' : ''}`}
                              onClick={() => alternarDia(i)}
                              aria-label={h.dia}
                            />
                            <span className="dia-nome">{h.dia}</span>
                          </div>
                          <div className="dia-corpo">
                            {!h.ativo ? (
                              <span className="dia-fechado">Fechado</span>
                            ) : (
                              <div className="dia-turnos">
                                <input
                                  type="time"
                                  className="hora-input"
                                  value={h.abertura}
                                  onChange={(e) => atualizarHorario(i, 'abertura', e.target.value)}
                                />
                                <span className="hora-dash">até</span>
                                <input
                                  type="time"
                                  className="hora-input"
                                  value={h.fechamento}
                                  onChange={(e) => atualizarHorario(i, 'fechamento', e.target.value)}
                                />
                                {(h.intervalos ?? []).map((it, k) => (
                                  <div className="intervalo" key={k}>
                                    <span className="intervalo-label">Intervalo</span>
                                    <input
                                      type="time"
                                      className="hora-input"
                                      value={it.inicio}
                                      onChange={(e) => atualizarIntervalo(i, k, 'inicio', e.target.value)}
                                    />
                                    <span className="hora-dash">às</span>
                                    <input
                                      type="time"
                                      className="hora-input"
                                      value={it.fim}
                                      onChange={(e) => atualizarIntervalo(i, k, 'fim', e.target.value)}
                                    />
                                    <button
                                      className="btn-rm"
                                      onClick={() => removerIntervalo(i, k)}
                                      aria-label="Remover intervalo"
                                    >
                                      <X size={13} strokeWidth={2} />
                                    </button>
                                  </div>
                                ))}
                                <button className="btn-add-int" onClick={() => adicionarIntervalo(i)}>
                                  <Plus size={13} strokeWidth={2} />
                                  Intervalo
                                </button>
                              </div>
                            )}
                            {erroDia && <div className="dia-erro">{erroDia}</div>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <button className="btn" onClick={copiarSegunda} style={{ marginTop: 12 }}>
                    <Copy size={15} strokeWidth={2} />
                    Copiar segunda para os dias úteis
                  </button>
                </div>
              </section>
            )}

            {secaoAtiva === 'horarios' && (
              <section className="cfg-card">
                <header className="cfg-card-header">
                  <div className="cfg-card-title">Dias sem atendimento</div>
                  <div className="cfg-card-sub">
                    Férias, feriados ou qualquer dia em que a agenda fica fechada. Nesses dias ninguém consegue agendar, nem o bot
                  </div>
                </header>
                <div className="cfg-card-body">
                  <div className="bloqueio-form">
                    <label className="bloqueio-campo">
                      <span>De</span>
                      <input
                        type="date"
                        aria-label="Bloquear a partir de"
                        value={novoBloqueio.inicio}
                        onChange={(e) => setNovoBloqueio((p) => ({ ...p, inicio: e.target.value }))}
                      />
                    </label>
                    <label className="bloqueio-campo">
                      <span>Até</span>
                      <input
                        type="date"
                        aria-label="Bloquear até"
                        value={novoBloqueio.fim}
                        min={novoBloqueio.inicio || undefined}
                        onChange={(e) => setNovoBloqueio((p) => ({ ...p, fim: e.target.value }))}
                      />
                    </label>
                    <label className="bloqueio-campo bloqueio-motivo">
                      <span>Motivo (opcional)</span>
                      <input
                        type="text"
                        aria-label="Motivo do bloqueio"
                        maxLength={120}
                        placeholder="Ex.: Férias, feriado, congresso"
                        value={novoBloqueio.motivo}
                        onChange={(e) => setNovoBloqueio((p) => ({ ...p, motivo: e.target.value }))}
                      />
                    </label>
                    <button className="btn" onClick={adicionarBloqueio}>
                      <Plus size={15} strokeWidth={2} />
                      Bloquear
                    </button>
                  </div>
                  {erroBloqueio && <div className="dia-erro">{erroBloqueio}</div>}

                  {(config.bloqueios ?? []).length === 0 ? (
                    <p className="bloqueio-vazio">Nenhum dia bloqueado.</p>
                  ) : (
                    <ul className="bloqueio-lista">
                      {config.bloqueios.map((b, i) => (
                        <li className="bloqueio-item" key={`${b.inicio}-${b.fim}-${i}`}>
                          <CalendarOff size={15} strokeWidth={2} />
                          <span className="bloqueio-periodo">{formatarPeriodo(b)}</span>
                          {b.motivo && <span className="bloqueio-texto">{b.motivo}</span>}
                          <button
                            className="btn-rm"
                            onClick={() => removerBloqueio(i)}
                            aria-label={`Remover bloqueio de ${formatarPeriodo(b)}`}
                          >
                            <X size={13} strokeWidth={2} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="bloqueio-aviso">
                    Consultas já marcadas nesses dias não são canceladas. Clique em Salvar para aplicar.
                  </p>
                </div>
              </section>
            )}

            {secaoAtiva === 'equipe' && (
              <>
                <section className="cfg-card">
                  <header className="cfg-card-header">
                    <div className="cfg-card-title">Especialidades</div>
                    <div className="cfg-card-sub">Aparecem como opção na tela de agendamentos</div>
                  </header>
                  <div className="cfg-card-body">
                    <div className="conv-wrap">
                      {(config.listaEspecialidades ?? []).map((e, i) => (
                        <div className="conv-tag" key={e}>
                          {e}
                          <button onClick={() => removerEspecialidade(i)} aria-label={`Remover ${e}`}>
                            <X size={13} strokeWidth={2} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="add-conv-row">
                      <input
                        type="text"
                        value={novaEspecialidade}
                        placeholder="Adicionar especialidade..."
                        onChange={(e) => setNovaEspecialidade(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && adicionarEspecialidade()}
                      />
                      <button className="btn btn-primary" onClick={adicionarEspecialidade}>
                        <Plus size={15} strokeWidth={2} />
                        Adicionar
                      </button>
                    </div>
                  </div>
                </section>

                <section className="cfg-card cfg-card-espaco">
                  <header className="cfg-card-header">
                    <div className="cfg-card-title">Médicos</div>
                    <div className="cfg-card-sub">
                      Cada médico fica ligado a uma especialidade
                    </div>
                  </header>
                  <div className="cfg-card-body">
                    <div className="medico-lista">
                      {(config.medicos ?? []).length === 0 && (
                        <div className="medico-vazio">Nenhum médico cadastrado.</div>
                      )}
                      {(config.medicos ?? []).map((m, i) => (
                        <div className="medico-item" key={`${m.nome}-${m.especialidade}`}>
                          <div className="medico-ident">
                            <span className="medico-nome">{m.nome}</span>
                            {m.especialidade && <span className="medico-esp">{m.especialidade}</span>}
                          </div>
                          <input
                            className="medico-crm"
                            type="text"
                            maxLength={30}
                            value={m.crm ?? ''}
                            placeholder="CRM/UF 00000"
                            aria-label={`CRM de ${m.nome}`}
                            onChange={(e) => atualizarCrmMedico(i, e.target.value)}
                          />
                          <div className="medico-preco">
                            <span>R$</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={m.valorConsulta ?? ''}
                              placeholder="0,00"
                              aria-label={`Valor da consulta de ${m.nome}`}
                              onChange={(e) => atualizarValorMedico(i, e.target.value)}
                            />
                          </div>
                          <input
                            className="medico-extra"
                            type="text"
                            maxLength={300}
                            value={m.informacoesExtras ?? ''}
                            placeholder="Informações extras"
                            aria-label={`Informações extras de ${m.nome}`}
                            onChange={(e) => atualizarInfoMedico(i, e.target.value)}
                          />
                          <button
                            className="medico-remover"
                            onClick={() => removerMedico(i)}
                            aria-label={`Remover ${m.nome}`}
                          >
                            <X size={15} strokeWidth={2} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="medico-form">
                      <div className="field">
                        <label>Nome do médico</label>
                        <input
                          type="text"
                          value={novoMedico.nome}
                          placeholder="Nome do médico..."
                          onChange={(e) => setNovoMedico((m) => ({ ...m, nome: e.target.value }))}
                          onKeyDown={(e) => e.key === 'Enter' && adicionarMedico()}
                        />
                      </div>
                      <div className="field">
                        <label>Especialidade</label>
                        <select
                          value={novoMedico.especialidade}
                          onChange={(e) => setNovoMedico((m) => ({ ...m, especialidade: e.target.value }))}
                        >
                          <option value="">Selecione...</option>
                          {(config.listaEspecialidades ?? []).map((e) => (
                            <option key={e} value={e}>{e}</option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label>CRM</label>
                        <input
                          type="text"
                          maxLength={30}
                          value={novoMedico.crm}
                          placeholder="CRM/UF 00000"
                          onChange={(e) => setNovoMedico((m) => ({ ...m, crm: e.target.value }))}
                          onKeyDown={(e) => e.key === 'Enter' && adicionarMedico()}
                        />
                      </div>
                      <div className="field">
                        <label>Valor da consulta</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={novoMedico.valorConsulta}
                          placeholder="Valor (R$)"
                          onChange={(e) => setNovoMedico((m) => ({ ...m, valorConsulta: e.target.value }))}
                          onKeyDown={(e) => e.key === 'Enter' && adicionarMedico()}
                        />
                      </div>
                      <div className="field medico-form-extra">
                        <label>Informações extras</label>
                        <input
                          type="text"
                          maxLength={300}
                          value={novoMedico.informacoesExtras}
                          placeholder="Informações extras..."
                          onChange={(e) => setNovoMedico((m) => ({ ...m, informacoesExtras: e.target.value }))}
                          onKeyDown={(e) => e.key === 'Enter' && adicionarMedico()}
                        />
                      </div>
                      <button className="btn btn-primary medico-form-btn" onClick={adicionarMedico}>
                        <Plus size={15} strokeWidth={2} />
                        Adicionar médico
                      </button>
                    </div>
                  </div>
                </section>
              </>
            )}

            {secaoAtiva === 'convenios' && (
              <section className="cfg-card">
                <header className="cfg-card-header">
                  <div className="cfg-card-title">Convênios aceitos</div>
                  <div className="cfg-card-sub">O bot responderá automaticamente com essa lista</div>
                </header>
                <div className="cfg-card-body">
                  <div className="conv-wrap">
                    {config.convenios.map((c, i) => (
                      <div className="conv-tag" key={c}>
                        {c}
                        <button onClick={() => removerConvenio(i)} aria-label={`Remover ${c}`}>
                          <X size={13} strokeWidth={2} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="add-conv-row">
                    <input
                      type="text"
                      value={novoConvenio}
                      placeholder="Adicionar convênio..."
                      onChange={(e) => setNovoConvenio(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && adicionarConvenio()}
                    />
                    <button className="btn btn-primary" onClick={adicionarConvenio}>
                      <Plus size={15} strokeWidth={2} />
                      Adicionar
                    </button>
                  </div>
                </div>
              </section>
            )}

            {secaoAtiva === 'exames' && (
              <section className="cfg-card">
                <header className="cfg-card-header">
                  <div className="cfg-card-title">Preparo de exames</div>
                  <div className="cfg-card-sub">
                    Instruções enviadas automaticamente pelo bot quando solicitado
                  </div>
                </header>
                <div className="cfg-card-body">
                  <div className="exames-list">
                    {config.preparoExames.map((ex, i) => (
                      <div className="exame-item" key={i}>
                        <div className="exame-item-head">
                          <div className="field">
                            <label>Nome do exame</label>
                            <input
                              type="text"
                              className="exame-nome-input"
                              placeholder="Ex: Hemograma completo"
                              value={ex.nome}
                              onChange={(e) => atualizarExame(i, 'nome', e.target.value)}
                            />
                          </div>
                          <button
                            type="button"
                            className="btn-remover-exame"
                            onClick={() => removerExame(i)}
                            aria-label="Remover exame"
                          >
                            <Trash2 size={14} strokeWidth={1.8} />
                          </button>
                        </div>
                        <div className="field">
                          <label>Recomendações</label>
                          <textarea
                            rows={2}
                            placeholder="Ex: Jejum de 8 horas."
                            value={ex.instrucoes}
                            onChange={(e) => atualizarExame(i, 'instrucoes', e.target.value)}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <button className="btn" onClick={adicionarExame} style={{ marginTop: 12 }}>
                    <Plus size={15} strokeWidth={2} />
                    Adicionar exame
                  </button>
                </div>
              </section>
            )}

            {secaoAtiva === 'bot' && (
              <section className="cfg-card">
                <header className="cfg-card-header">
                  <div className="cfg-card-title">Mensagens do assistente</div>
                  <div className="cfg-card-sub">Textos padrão enviados em momentos específicos</div>
                </header>
                <div className="cfg-card-body form-grid">
                  <div className="field form-full">
                    <label>Mensagem de boas-vindas</label>
                    <textarea
                      rows={3}
                      value={config.mensagensBot.boasVindas}
                      onChange={(e) => atualizarMensagemBot('boasVindas', e.target.value)}
                    />
                  </div>
                  <div className="field form-full">
                    <label>Mensagem de transferência para humano</label>
                    <textarea
                      rows={3}
                      value={config.mensagensBot.transferenciaHumano}
                      onChange={(e) => atualizarMensagemBot('transferenciaHumano', e.target.value)}
                    />
                  </div>
                  <div className="field form-full">
                    <label>Mensagem fora do horário</label>
                    <textarea
                      rows={3}
                      value={config.mensagensBot.foraHorario}
                      onChange={(e) => atualizarMensagemBot('foraHorario', e.target.value)}
                    />
                  </div>
                  <div className="field form-full">
                    <label>Mensagem de encerramento</label>
                    <textarea
                      rows={2}
                      value={config.mensagensBot.encerramento}
                      onChange={(e) => atualizarMensagemBot('encerramento', e.target.value)}
                    />
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}