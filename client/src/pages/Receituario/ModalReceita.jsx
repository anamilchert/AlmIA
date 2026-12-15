import { useEffect, useState } from 'react';
import { X, Search, Plus, Trash2 } from 'lucide-react';
import { listarPacientes } from '../../api/pacienteApi';
import { criarReceita } from '../../api/receitaApi';
import { getClinicConfig } from '../../api/clinicConfigApi';

const ITEM_VAZIO = { medicamento: '', posologia: '', quantidade: '' };

export default function ModalReceita({ onFechar, onSalvo }) {
  const [pacientes, setPacientes] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [busca, setBusca] = useState('');
  const [paciente, setPaciente] = useState(null);
  const [tipo, setTipo] = useState('simples');
  const [medico, setMedico] = useState('');
  const [crm, setCrm] = useState('');
  const [endereco, setEndereco] = useState('');
  const [itens, setItens] = useState([{ ...ITEM_VAZIO }]);
  const [observacoes, setObservacoes] = useState('');
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    listarPacientes().then(setPacientes).catch(() => setPacientes([]));
    getClinicConfig()
      .then((config) => setMedicos(config.medicos || []))
      .catch(() => setMedicos([]));
  }, []);

  const controlado = tipo === 'controle_especial';

  const encontrados = busca.trim()
    ? pacientes.filter((p) => p.nome.toLowerCase().includes(busca.toLowerCase())).slice(0, 5)
    : [];

  function atualizarItem(index, campo, valor) {
    setItens((lista) => lista.map((it, i) => (i === index ? { ...it, [campo]: valor } : it)));
  }

  function adicionarItem() {
    setItens((lista) => [...lista, { ...ITEM_VAZIO }]);
  }

  function removerItem(index) {
    setItens((lista) => (lista.length === 1 ? lista : lista.filter((_, i) => i !== index)));
  }

  async function handleSalvar(e) {
    e.preventDefault();
    if (!paciente) return setErro('Escolha o paciente.');
    setErro(null);
    setSalvando(true);
    try {
      const nova = await criarReceita({
        pacienteId: paciente._id,
        tipo,
        medico,
        crm,
        pacienteEndereco: controlado ? endereco : '',
        itens,
        observacoes,
      });
      onSalvo(nova);
    } catch (err) {
      setErro(err.message);
      setSalvando(false);
    }
  }

  return (
    <div className="rec-overlay" onClick={onFechar}>
      <form className="rec-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSalvar}>
        <div className="rec-head">
          <h2>Nova receita</h2>
          <button type="button" className="rec-fechar" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="rec-corpo">
          <div className="rec-campo">
            <span>Tipo de receita</span>
            <div className="rec-tipos">
              <button
                type="button"
                className={`rec-tipo ${tipo === 'simples' ? 'ativo' : ''}`}
                onClick={() => setTipo('simples')}
              >
                Receita simples
              </button>
              <button
                type="button"
                className={`rec-tipo ${controlado ? 'ativo' : ''}`}
                onClick={() => setTipo('controle_especial')}
              >
                Controle especial
              </button>
            </div>
            {controlado && (
              <div className="rec-dica">
                Exige CRM, endereço do paciente e quantidade de cada medicamento. É impressa em 2 vias e
                vale 30 dias a partir da emissão.
              </div>
            )}
          </div>

          <div className="rec-campo">
            <span>Paciente</span>
            {paciente ? (
              <div className="rec-escolhido">
                <strong>{paciente.nome}</strong>
                <button type="button" className="rec-link" onClick={() => setPaciente(null)}>
                  Trocar
                </button>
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
                        onClick={() => {
                          setPaciente(p);
                          setBusca('');
                        }}
                      >
                        {p.nome}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {controlado && (
            <label className="rec-campo">
              <span>Endereço do paciente</span>
              <input
                value={endereco}
                placeholder="Rua, número, bairro, cidade"
                onChange={(e) => setEndereco(e.target.value)}
              />
            </label>
          )}

          <div className="rec-linha">
            <label className="rec-campo">
              <span>Médico</span>
              <input
                list="rec-medicos"
                value={medico}
                placeholder="Nome do médico"
                onChange={(e) => setMedico(e.target.value)}
              />
              <datalist id="rec-medicos">
                {medicos.map((m) => (
                  <option key={`${m.nome}-${m.especialidade}`} value={m.nome} />
                ))}
              </datalist>
            </label>
            <label className="rec-campo">
              <span>{controlado ? 'CRM (obrigatório)' : 'CRM'}</span>
              <input value={crm} placeholder="CRM/UF 00000" onChange={(e) => setCrm(e.target.value)} />
            </label>
          </div>

          <div className="rec-campo">
            <span>Medicamentos</span>
            <div className="rec-itens">
              {itens.map((it, i) => (
                <div className="rec-item" key={i}>
                  <input
                    placeholder="Medicamento e dosagem"
                    aria-label={`Medicamento ${i + 1}`}
                    value={it.medicamento}
                    onChange={(e) => atualizarItem(i, 'medicamento', e.target.value)}
                  />
                  <input
                    placeholder="Posologia (como tomar)"
                    aria-label={`Posologia ${i + 1}`}
                    value={it.posologia}
                    onChange={(e) => atualizarItem(i, 'posologia', e.target.value)}
                  />
                  <input
                    placeholder={controlado ? 'Quantidade em número e por extenso' : 'Quantidade (opcional)'}
                    aria-label={`Quantidade ${i + 1}`}
                    value={it.quantidade}
                    onChange={(e) => atualizarItem(i, 'quantidade', e.target.value)}
                  />
                  <button
                    type="button"
                    className="rec-icone"
                    onClick={() => removerItem(i)}
                    disabled={itens.length === 1}
                    aria-label={`Remover medicamento ${i + 1}`}
                  >
                    <Trash2 size={14} strokeWidth={1.8} />
                  </button>
                </div>
              ))}
            </div>
            <button type="button" className="rec-link" onClick={adicionarItem}>
              <Plus size={13} strokeWidth={2} /> Adicionar medicamento
            </button>
          </div>

          <label className="rec-campo">
            <span>Observações</span>
            <textarea
              rows={2}
              maxLength={500}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </label>

          {erro && <div className="rec-erro">{erro}</div>}
        </div>

        <div className="rec-rodape">
          <button type="button" className="rec-btn" onClick={onFechar}>
            Cancelar
          </button>
          <button type="submit" className="rec-btn rec-btn-primario" disabled={salvando}>
            {salvando ? 'Emitindo...' : 'Emitir receita'}
          </button>
        </div>
      </form>
    </div>
  );
}
