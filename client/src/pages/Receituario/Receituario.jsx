import { useEffect, useState } from 'react';
import { Plus, Eye, Ban } from 'lucide-react';
import { listarReceitas, cancelarReceita } from '../../api/receitaApi';
import { useAuth } from '../../context/AuthContext';
import ModalReceita from './ModalReceita';
import VisualizarReceita from './VisualizarReceita';
import './Receituario.css';

const FILTROS = [
  { id: 'todas', label: 'Todas' },
  { id: 'simples', label: 'Simples' },
  { id: 'controle_especial', label: 'Controle especial' },
];

const ROTULO_TIPO = { simples: 'Simples', controle_especial: 'Controle especial' };

function formatarData(valor) {
  return new Date(valor).toLocaleDateString('pt-BR');
}

function ModalCancelar({ receita, onFechar, onCancelada }) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  async function confirmar(e) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      const atualizada = await cancelarReceita(receita._id, motivo);
      onCancelada(atualizada);
    } catch (err) {
      setErro(err.message);
      setSalvando(false);
    }
  }

  return (
    <div className="rec-overlay" onClick={onFechar}>
      <form
        className="rec-modal rec-modal-pequeno"
        onClick={(e) => e.stopPropagation()}
        onSubmit={confirmar}
      >
        <div className="rec-head">
          <h2>Cancelar receita</h2>
        </div>
        <div className="rec-corpo">
          <p className="rec-texto">
            A receita de <strong>{receita.pacienteNome}</strong> será marcada como cancelada e não poderá
            mais ser impressa. Essa ação não pode ser desfeita.
          </p>
          <label className="rec-campo">
            <span>Motivo do cancelamento</span>
            <textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </label>
          {erro && <div className="rec-erro">{erro}</div>}
        </div>
        <div className="rec-rodape">
          <button type="button" className="rec-btn" onClick={onFechar}>
            Voltar
          </button>
          <button type="submit" className="rec-btn rec-btn-perigo" disabled={salvando}>
            {salvando ? 'Cancelando...' : 'Cancelar receita'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Receituario() {
  const { usuario } = useAuth();
  const ehGestor = usuario?.papel === 'gestor';

  const [receitas, setReceitas] = useState([]);
  const [filtro, setFiltro] = useState('todas');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [criando, setCriando] = useState(false);
  const [visualizando, setVisualizando] = useState(null);
  const [cancelando, setCancelando] = useState(null);

  useEffect(() => {
    listarReceitas()
      .then(setReceitas)
      .catch((err) => setErro(err.message))
      .finally(() => setCarregando(false));
  }, []);

  const visiveis = receitas.filter((r) => filtro === 'todas' || r.tipo === filtro);

  function aoEmitir(nova) {
    setReceitas((lista) => [nova, ...lista]);
    setCriando(false);
    setVisualizando(nova);
  }

  function aoCancelar(atualizada) {
    setReceitas((lista) => lista.map((r) => (r._id === atualizada._id ? atualizada : r)));
    setCancelando(null);
  }

  return (
    <div className="rec-page">
      <header className="rec-topbar">
        <span className="rec-title">Receituário</span>
        {ehGestor && (
          <button className="rec-btn rec-btn-primario" onClick={() => setCriando(true)}>
            <Plus size={15} strokeWidth={2} />
            Nova receita
          </button>
        )}
      </header>

      {erro && <div className="rec-pagina-erro">{erro}</div>}

      <div className="rec-filtros">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            className={`rec-filtro ${filtro === f.id ? 'ativo' : ''}`}
            onClick={() => setFiltro(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="rec-lista">
        {carregando && <p className="rec-vazio">Carregando...</p>}
        {!carregando && visiveis.length === 0 && <p className="rec-vazio">Nenhuma receita encontrada.</p>}
        {visiveis.map((r) => (
          <div className={`rec-card ${r.status === 'cancelada' ? 'cancelada' : ''}`} key={r._id}>
            <div className="rec-card-info">
              <div className="rec-card-nome">
                {r.pacienteNome}
                <span className={`rec-tag rec-tag-${r.tipo}`}>{ROTULO_TIPO[r.tipo]}</span>
                {r.status === 'cancelada' && <span className="rec-tag rec-tag-cancelada">Cancelada</span>}
              </div>
              <div className="rec-card-sub">
                {r.medico} · {formatarData(r.emitidaEm)} · {r.itens.length}{' '}
                {r.itens.length === 1 ? 'medicamento' : 'medicamentos'}
              </div>
            </div>
            <div className="rec-card-acoes">
              <button
                className="rec-btn"
                onClick={() => setVisualizando(r)}
                aria-label={`Visualizar receita de ${r.pacienteNome}`}
              >
                <Eye size={14} strokeWidth={1.8} />
                Visualizar
              </button>
              {ehGestor && r.status === 'emitida' && (
                <button
                  className="rec-btn rec-btn-perigo-claro"
                  onClick={() => setCancelando(r)}
                  aria-label={`Cancelar receita de ${r.pacienteNome}`}
                >
                  <Ban size={14} strokeWidth={1.8} />
                  Cancelar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {criando && <ModalReceita onFechar={() => setCriando(false)} onSalvo={aoEmitir} />}
      {visualizando && (
        <VisualizarReceita receita={visualizando} onFechar={() => setVisualizando(null)} />
      )}
      {cancelando && (
        <ModalCancelar
          receita={cancelando}
          onFechar={() => setCancelando(null)}
          onCancelada={aoCancelar}
        />
      )}
    </div>
  );
}
