import { useEffect, useState } from 'react';
import { X, Search } from 'lucide-react';
import { listarPacientes } from '../../api/pacienteApi';
import { criarAtestado } from '../../api/atestadoApi';
import { getClinicConfig } from '../../api/clinicConfigApi';
import { TIPOS_ATESTADO, hojeISO, dataParaEnvio, textoPadrao } from '../../utils/atestado';
import '../Receituario/Receituario.css';
import './Atestados.css';

export default function ModalAtestado({
  onFechar, onSalvo, pacienteInicial = null, anotacaoId = null, medicoInicial = ''
}) {
  const [pacientes, setPacientes] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [busca, setBusca] = useState('');
  const [paciente, setPaciente] = useState(pacienteInicial);
  const [tipo, setTipo] = useState('afastamento');
  const [medicoIdx, setMedicoIdx] = useState('');
  const [crm, setCrm] = useState('');
  const [data, setData] = useState(hojeISO);
  const [dias, setDias] = useState('');
  const [horaInicio, setHoraInicio] = useState('');
  const [horaFim, setHoraFim] = useState('');
  const [acompanhante, setAcompanhante] = useState('');
  const [informarCid, setInformarCid] = useState(false);
  const [cid, setCid] = useState('');
  const [texto, setTexto] = useState('');
  const [textoEditado, setTextoEditado] = useState(false);
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    listarPacientes().then(setPacientes).catch(() => setPacientes([]));
    getClinicConfig()
      .then((config) => {
        const lista = config.medicos || [];
        setMedicos(lista);
        const indice = medicoInicial ? lista.findIndex((m) => m.nome === medicoInicial) : -1;
        if (indice >= 0) {
          setMedicoIdx(String(indice));
          setCrm(lista[indice].crm || '');
        }
      })
      .catch(() => setMedicos([]));
  }, []);

  const textoGerado = textoPadrao({
    tipo, paciente: paciente?.nome || '', dias, data, horaInicio, horaFim, acompanhante
  });

  useEffect(() => {
    if (!textoEditado) setTexto(textoGerado);
  }, [textoGerado, textoEditado]);

  const medicoAtual = medicoIdx === '' ? null : medicos[Number(medicoIdx)];
  const afastamento = tipo === 'afastamento';

  const encontrados = busca.trim()
    ? pacientes.filter((p) => p.nome.toLowerCase().includes(busca.toLowerCase())).slice(0, 5)
    : [];

  function escolherMedico(valor) {
    setMedicoIdx(valor);
    const escolhido = valor === '' ? null : medicos[Number(valor)];
    setCrm(escolhido?.crm || '');
  }

  function escolherPaciente(p) {
    setPaciente(p);
    setBusca('');
  }

  function editarTexto(valor) {
    setTexto(valor);
    setTextoEditado(true);
  }

  function restaurarTexto() {
    setTextoEditado(false);
    setTexto(textoGerado);
  }

  async function handleSalvar(e) {
    e.preventDefault();
    if (!paciente) return setErro('Escolha o paciente.');
    if (!medicoAtual) return setErro('Escolha o médico.');
    if (!data) return setErro('Informe a data.');
    if (afastamento && !(Number(dias) >= 1)) return setErro('Informe os dias de afastamento.');
    if (tipo === 'acompanhante' && !acompanhante.trim()) return setErro('Informe o nome do acompanhante.');
    if (!texto.trim()) return setErro('O texto do atestado não pode ficar vazio.');
    setErro(null);
    setSalvando(true);
    try {
      const novo = await criarAtestado({
        pacienteId: paciente._id,
        anotacaoId,
        tipo,
        medico: medicoAtual.nome,
        crm,
        data: dataParaEnvio(data),
        diasAfastamento: afastamento ? Number(dias) : undefined,
        horaInicio: afastamento ? '' : horaInicio,
        horaFim: afastamento ? '' : horaFim,
        acompanhanteNome: tipo === 'acompanhante' ? acompanhante : '',
        cid: afastamento && informarCid ? cid : '',
        cidAutorizado: afastamento && informarCid,
        texto
      });
      onSalvo(novo);
    } catch (err) {
      setErro(err.message);
      setSalvando(false);
    }
  }

  return (
    <div className="rec-overlay" onClick={onFechar}>
      <form className="rec-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSalvar}>
        <div className="rec-head">
          <h2>Novo atestado</h2>
          <button type="button" className="rec-fechar" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="rec-corpo">
          <div className="rec-campo">
            <span>Tipo de atestado</span>
            <div className="rec-tipos ate-tipos">
              {TIPOS_ATESTADO.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  className={`rec-tipo ${tipo === t.id ? 'ativo' : ''}`}
                  onClick={() => setTipo(t.id)}
                >
                  {t.rotulo}
                </button>
              ))}
            </div>
          </div>

          <div className="rec-campo">
            <span>Paciente</span>
            {paciente ? (
              <div className="rec-escolhido">
                <strong>{paciente.nome}</strong>
                {!pacienteInicial && (
                  <button type="button" className="rec-link" onClick={() => setPaciente(null)}>
                    Trocar
                  </button>
                )}
              </div>
            ) : (
              <div className="rec-busca">
                <div className="rec-busca-input">
                  <Search size={15} strokeWidth={1.8} />
                  <input
                    placeholder="Buscar paciente..."
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                  />
                </div>
                {busca.trim() && (
                  <div className="rec-busca-lista">
                    {encontrados.length === 0 && (
                      <div className="rec-busca-vazio">Nenhum paciente encontrado.</div>
                    )}
                    {encontrados.map((p) => (
                      <button
                        type="button"
                        key={p._id}
                        className="rec-busca-opcao"
                        onClick={() => escolherPaciente(p)}
                      >
                        {p.nome}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="rec-linha">
            <label className="rec-campo">
              <span>Médico</span>
              <select aria-label="Médico" value={medicoIdx} onChange={(e) => escolherMedico(e.target.value)}>
                <option value="">Selecione o médico...</option>
                {medicos.map((m, i) => (
                  <option key={`${m.nome}-${m.especialidade}-${i}`} value={i}>
                    {m.especialidade ? `${m.nome} — ${m.especialidade}` : m.nome}
                  </option>
                ))}
              </select>
              {medicos.length === 0 && (
                <small className="rec-dica">Cadastre os médicos em Configurações da clínica.</small>
              )}
            </label>
            <label className="rec-campo">
              <span>CRM</span>
              <input value={crm} placeholder="CRM/UF 00000" onChange={(e) => setCrm(e.target.value)} />
            </label>
          </div>

          <div className="rec-linha">
            <label className="rec-campo">
              <span>{afastamento ? 'A partir de' : 'Data da consulta'}</span>
              <input type="date" aria-label="Data" value={data} onChange={(e) => setData(e.target.value)} />
            </label>

            {afastamento ? (
              <label className="rec-campo">
                <span>Dias de afastamento</span>
                <input
                  type="number"
                  min="1"
                  max="365"
                  aria-label="Dias de afastamento"
                  value={dias}
                  onChange={(e) => setDias(e.target.value)}
                />
              </label>
            ) : (
              <>
                <label className="rec-campo">
                  <span>Entrada</span>
                  <input
                    type="time"
                    aria-label="Horário de entrada"
                    value={horaInicio}
                    onChange={(e) => setHoraInicio(e.target.value)}
                  />
                </label>
                <label className="rec-campo">
                  <span>Saída</span>
                  <input
                    type="time"
                    aria-label="Horário de saída"
                    value={horaFim}
                    onChange={(e) => setHoraFim(e.target.value)}
                  />
                </label>
              </>
            )}
          </div>

          {tipo === 'acompanhante' && (
            <label className="rec-campo">
              <span>Nome do acompanhante</span>
              <input
                aria-label="Nome do acompanhante"
                value={acompanhante}
                onChange={(e) => setAcompanhante(e.target.value)}
              />
            </label>
          )}

          {afastamento && (
            <div className="rec-campo">
              <label className="rec-check">
                <input
                  type="checkbox"
                  checked={informarCid}
                  onChange={(e) => setInformarCid(e.target.checked)}
                />
                O paciente autorizou informar o CID no atestado
              </label>
              {informarCid && (
                <input
                  aria-label="CID"
                  placeholder="Ex.: M54.5"
                  value={cid}
                  onChange={(e) => setCid(e.target.value)}
                />
              )}
            </div>
          )}

          <div className="rec-campo">
            <span>Texto do atestado</span>
            <textarea
              className="ate-texto"
              rows={5}
              maxLength={2000}
              aria-label="Texto do atestado"
              value={texto}
              onChange={(e) => editarTexto(e.target.value)}
            />
            {textoEditado && (
              <button type="button" className="rec-link" onClick={restaurarTexto}>
                Restaurar texto padrão
              </button>
            )}
          </div>

          {erro && <div className="rec-erro">{erro}</div>}
        </div>

        <div className="rec-rodape">
          <button type="button" className="rec-btn" onClick={onFechar}>
            Cancelar
          </button>
          <button type="submit" className="rec-btn rec-btn-primario" disabled={salvando}>
            {salvando ? 'Emitindo...' : 'Emitir atestado'}
          </button>
        </div>
      </form>
    </div>
  );
}
