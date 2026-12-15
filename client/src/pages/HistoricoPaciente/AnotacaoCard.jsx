import { useState } from 'react';
import { FilePlus2, FileCheck, Pencil, Trash2, FileText } from 'lucide-react';
import { TITULO_ATESTADO } from '../../utils/atestado';

const TITULO_RECEITA = {
  simples: 'Receita simples',
  controle_especial: 'Receita de controle especial',
};

function formatarDataHora(valor) {
  return new Date(valor).toLocaleString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export default function AnotacaoCard({
  evento, ehGestor, ehAutor, onEditar, onExcluir, onAdicionarReceita, onVerReceita,
  onAdicionarAtestado, onVerAtestado,
}) {
  const [editando, setEditando] = useState(false);
  const [rascunho, setRascunho] = useState(evento.detalhe);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(null);

  const contexto = [
    evento.medico,
    evento.especialidade,
    evento.consultaEm && `consulta de ${formatarDataHora(evento.consultaEm)}`,
  ].filter(Boolean);

  async function executar(acao) {
    setOcupado(true);
    setErro(null);
    try {
      await acao();
    } catch (err) {
      setErro(err.message);
      setOcupado(false);
    }
  }

  function salvarEdicao() {
    if (!rascunho.trim()) {
      setErro('Escreva a anotação.');
      return;
    }
    executar(async () => {
      await onEditar(evento.id, rascunho);
      setEditando(false);
      setOcupado(false);
    });
  }

  function excluir() {
    executar(() => onExcluir(evento.id));
  }

  return (
    <div className="an-card">
      {contexto.length > 0 && <div className="an-contexto">{contexto.join(' · ')}</div>}

      {editando ? (
        <div className="an-edicao">
          <textarea
            rows={5}
            maxLength={5000}
            aria-label="Editar anotação"
            value={rascunho}
            onChange={(e) => setRascunho(e.target.value)}
          />
          <div className="an-acoes-form">
            <button type="button" className="an-btn" onClick={() => { setEditando(false); setErro(null); }}>
              Cancelar
            </button>
            <button type="button" className="an-btn an-btn-primario" onClick={salvarEdicao} disabled={ocupado}>
              {ocupado ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </div>
        </div>
      ) : (
        <div className="an-texto">{evento.detalhe}</div>
      )}

      <div className="an-rodape">
        {evento.autor && <span>por {evento.autor}</span>}
        {evento.editadaEm && <span>editada em {formatarDataHora(evento.editadaEm)}</span>}
      </div>

      {evento.atestados?.length > 0 && (
        <div className="an-receitas">
          {evento.atestados.map((t) => (
            <button
              type="button"
              key={t._id}
              className={`an-receita ${t.status === 'cancelado' ? 'cancelada' : ''}`}
              onClick={() => onVerAtestado(t)}
              aria-label={`Ver ${TITULO_ATESTADO[t.tipo] || 'atestado'}`}
            >
              <FileCheck size={14} />
              <span>
                {TITULO_ATESTADO[t.tipo] || 'Atestado'}
                {t.status === 'cancelado' ? ' (cancelado)' : ''}
              </span>
            </button>
          ))}
        </div>
      )}

      {evento.receitas.length > 0 && (
        <div className="an-receitas">
          {evento.receitas.map((r) => (
            <button
              type="button"
              key={r._id}
              className={`an-receita ${r.status === 'cancelada' ? 'cancelada' : ''}`}
              onClick={() => onVerReceita(r)}
              aria-label={`Ver ${TITULO_RECEITA[r.tipo] || 'receita'}`}
            >
              <FileText size={14} />
              <span>
                {TITULO_RECEITA[r.tipo] || 'Receita'}
                {r.status === 'cancelada' ? ' (cancelada)' : ''}
              </span>
              <small>{(r.itens || []).map((i) => i.medicamento).join(', ')}</small>
            </button>
          ))}
        </div>
      )}

      {erro && <div className="an-erro">{erro}</div>}

      {ehGestor && !editando && (
        <div className="an-acoes">
          <button type="button" className="an-link" onClick={() => onAdicionarReceita(evento)}>
            <FilePlus2 size={14} /> Adicionar receita
          </button>
          <button type="button" className="an-link" onClick={() => onAdicionarAtestado(evento)}>
            <FileCheck size={14} /> Adicionar atestado
          </button>
          {ehAutor && (
            <>
              <button type="button" className="an-link" onClick={() => { setRascunho(evento.detalhe); setEditando(true); }}>
                <Pencil size={13} /> Editar
              </button>
              {confirmandoExclusao ? (
                <span className="an-confirma">
                  Excluir? As receitas continuam no histórico.
                  <button type="button" className="an-sim" onClick={excluir} disabled={ocupado}>Sim</button>
                  <button type="button" className="an-nao" onClick={() => setConfirmandoExclusao(false)}>Não</button>
                </span>
              ) : (
                <button type="button" className="an-link an-link-perigo" onClick={() => setConfirmandoExclusao(true)}>
                  <Trash2 size={13} /> Excluir
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
