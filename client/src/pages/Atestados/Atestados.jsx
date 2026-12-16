import { useEffect, useState } from 'react';
import { Plus, Eye, Ban } from 'lucide-react';
import { listarAtestados, cancelarAtestado } from '../../api/atestadoApi';
import { TIPOS_ATESTADO, ROTULO_ATESTADO } from '../../utils/atestado';
import ModalAtestado from './ModalAtestado';
import VisualizarAtestado from './VisualizarAtestado';
import '../Receituario/Receituario.css';
import './Atestados.css';

const FILTROS = [{ id: 'todos', rotulo: 'Todos' }, ...TIPOS_ATESTADO];

function formatarData(valor) {
  return new Date(valor).toLocaleDateString('pt-BR');
}

function ModalCancelar({ atestado, onFechar, onCancelado }) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  async function confirmar(e) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    try {
      const atualizado = await cancelarAtestado(atestado._id, motivo);
      onCancelado(atualizado);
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
          <h2>Cancelar atestado</h2>
        </div>
        <div className="rec-corpo">
          <p className="rec-texto">
            O atestado de <strong>{atestado.pacienteNome}</strong> será marcado como cancelado e não poderá
            mais ser impresso. Essa ação não pode ser desfeita.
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
            {salvando ? 'Cancelando...' : 'Cancelar atestado'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Atestados() {
  const [atestados, setAtestados] = useState([]);
  const [filtro, setFiltro] = useState('todos');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);
  const [criando, setCriando] = useState(false);
  const [visualizando, setVisualizando] = useState(null);
  const [cancelando, setCancelando] = useState(null);

  useEffect(() => {
    listarAtestados()
      .then(setAtestados)
      .catch((err) => setErro(err.message))
      .finally(() => setCarregando(false));
  }, []);

  const visiveis = atestados.filter((a) => filtro === 'todos' || a.tipo === filtro);

  function aoEmitir(novo) {
    setAtestados((lista) => [novo, ...lista]);
    setCriando(false);
    setVisualizando(novo);
  }

  function aoCancelar(atualizado) {
    setAtestados((lista) => lista.map((a) => (a._id === atualizado._id ? atualizado : a)));
    setCancelando(null);
  }

  return (
    <div className="rec-page">
      <header className="rec-topbar">
        <span className="rec-title">Atestados</span>
        <button className="rec-btn rec-btn-primario" onClick={() => setCriando(true)}>
          <Plus size={15} strokeWidth={2} />
          Novo atestado
        </button>
      </header>

      {erro && <div className="rec-pagina-erro">{erro}</div>}

      <div className="rec-filtros">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            className={`rec-filtro ${filtro === f.id ? 'ativo' : ''}`}
            onClick={() => setFiltro(f.id)}
          >
            {f.rotulo}
          </button>
        ))}
      </div>

      <div className="rec-lista">
        {carregando && <p className="rec-vazio">Carregando...</p>}
        {!carregando && visiveis.length === 0 && <p className="rec-vazio">Nenhum atestado encontrado.</p>}
        {visiveis.map((a) => (
          <div className={`rec-card ${a.status === 'cancelado' ? 'cancelada' : ''}`} key={a._id}>
            <div className="rec-card-info">
              <div className="rec-card-nome">
                {a.pacienteNome}
                <span className={`rec-tag ate-tag-${a.tipo}`}>{ROTULO_ATESTADO[a.tipo]}</span>
                {a.status === 'cancelado' && <span className="rec-tag rec-tag-cancelada">Cancelado</span>}
              </div>
              <div className="rec-card-sub">
                {a.medico} · {formatarData(a.emitidoEm)}
                {a.tipo === 'afastamento' && a.diasAfastamento
                  ? ` · ${a.diasAfastamento} ${a.diasAfastamento === 1 ? 'dia' : 'dias'}`
                  : ''}
              </div>
            </div>
            <div className="rec-card-acoes">
              <button
                className="rec-btn"
                onClick={() => setVisualizando(a)}
                aria-label={`Visualizar atestado de ${a.pacienteNome}`}
              >
                <Eye size={14} strokeWidth={1.8} />
                Visualizar
              </button>
              {a.status === 'emitido' && (
                <button
                  className="rec-btn rec-btn-perigo-claro"
                  onClick={() => setCancelando(a)}
                  aria-label={`Cancelar atestado de ${a.pacienteNome}`}
                >
                  <Ban size={14} strokeWidth={1.8} />
                  Cancelar
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {criando && <ModalAtestado onFechar={() => setCriando(false)} onSalvo={aoEmitir} />}
      {visualizando && (
        <VisualizarAtestado atestado={visualizando} onFechar={() => setVisualizando(null)} />
      )}
      {cancelando && (
        <ModalCancelar
          atestado={cancelando}
          onFechar={() => setCancelando(null)}
          onCancelado={aoCancelar}
        />
      )}
    </div>
  );
}
