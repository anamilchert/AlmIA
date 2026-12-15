import { useEffect, useState } from 'react';
import { X, Search, Plus, Trash2 } from 'lucide-react';
import { listarPacientes, atualizarPaciente } from '../../api/pacienteApi';
import { criarReceita } from '../../api/receitaApi';
import { getClinicConfig } from '../../api/clinicConfigApi';
import './Receituario.css';
import EnderecoFields from '../../Components/EnderecoFields/EnderecoFields';
import {
  ENDERECO_VAZIO,
  enderecoCompleto,
  enderecosIguais,
  enderecoVazio,
  normalizarEndereco,
} from '../../utils/endereco';

const ITEM_VAZIO = { medicamento: '', posologia: '', quantidade: '' };

export default function ModalReceita({ onFechar, onSalvo, pacienteInicial = null, anotacaoId = null, medicoInicial = '' }) {
  const [pacientes, setPacientes] = useState([]);
  const [medicos, setMedicos] = useState([]);
  const [busca, setBusca] = useState('');
  const [paciente, setPaciente] = useState(pacienteInicial);
  const [tipo, setTipo] = useState('simples');
  const [medicoIdx, setMedicoIdx] = useState('');
  const [crm, setCrm] = useState('');
  const [endereco, setEndereco] = useState(() =>
    pacienteInicial ? { ...ENDERECO_VAZIO, ...normalizarEndereco(pacienteInicial.endereco) } : ENDERECO_VAZIO
  );
  const [salvarEndereco, setSalvarEndereco] = useState(() =>
    pacienteInicial ? enderecoVazio(pacienteInicial.endereco) : false
  );
  const [itens, setItens] = useState([{ ...ITEM_VAZIO }]);
  const [observacoes, setObservacoes] = useState('');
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

  const controlado = tipo === 'controle_especial';
  const medicoAtual = medicoIdx === '' ? null : medicos[Number(medicoIdx)];
  const enderecoCadastrado = !enderecoVazio(paciente?.endereco);
  const enderecoNovo = !enderecoVazio(endereco) && !enderecosIguais(endereco, paciente?.endereco);

  function escolherMedico(valor) {
    setMedicoIdx(valor);
    const escolhido = valor === '' ? null : medicos[Number(valor)];
    setCrm(escolhido?.crm || '');
  }

  function escolherPaciente(p) {
    setPaciente(p);
    setBusca('');
    setEndereco({ ...ENDERECO_VAZIO, ...normalizarEndereco(p.endereco) });
    setSalvarEndereco(enderecoVazio(p.endereco));
  }

  function trocarPaciente() {
    setPaciente(null);
    setEndereco(ENDERECO_VAZIO);
    setSalvarEndereco(false);
  }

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
    if (!medicoAtual) return setErro('Escolha o médico.');
    if (controlado && !enderecoCompleto(endereco)) {
      return setErro('Preencha rua, número, cidade e estado do paciente.');
    }
    setErro(null);
    setSalvando(true);
    try {
      const nova = await criarReceita({
        pacienteId: paciente._id,
        anotacaoId,
        tipo,
        medico: medicoAtual.nome,
        crm,
        pacienteEndereco: normalizarEndereco(endereco),
        itens,
        observacoes,
      });
      if (salvarEndereco && enderecoNovo) {
        await atualizarPaciente(paciente._id, { endereco: normalizarEndereco(endereco) }).catch(() => null);
      }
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
                {!pacienteInicial && (
                  <button type="button" className="rec-link" onClick={trocarPaciente}>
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

          <div className="rec-campo">
            <span>{controlado ? 'Endereço do paciente (obrigatório)' : 'Endereço do paciente'}</span>
            <EnderecoFields idPrefix="rec-end" obrigatorio={controlado} value={endereco} onChange={setEndereco} />
            {paciente && !enderecoCadastrado && enderecoVazio(endereco) && (
              <div className="rec-dica">Este paciente não tem endereço cadastrado. Digite o CEP ou preencha os campos.</div>
            )}
            {paciente && enderecoNovo && (
              <label className="rec-check">
                <input
                  type="checkbox"
                  checked={salvarEndereco}
                  onChange={(e) => setSalvarEndereco(e.target.checked)}
                />
                {enderecoCadastrado
                  ? 'Atualizar o endereço no cadastro do paciente'
                  : 'Salvar este endereço no cadastro do paciente'}
              </label>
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
              <span>{controlado ? 'CRM (obrigatório)' : 'CRM'}</span>
              <input value={crm} placeholder="CRM/UF 00000" onChange={(e) => setCrm(e.target.value)} />
              {medicoAtual && !medicoAtual.crm && (
                <small className="rec-dica">Sem CRM no cadastro do médico. Digite aqui.</small>
              )}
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
