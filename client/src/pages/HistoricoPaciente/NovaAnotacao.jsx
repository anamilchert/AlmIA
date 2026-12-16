import { useEffect, useRef, useState } from 'react';

export default function NovaAnotacao({ doAgendamento = false, rascunhoIA = null, onSalvar, onCancelar }) {
  const [texto, setTexto] = useState('');
  const [usouIA, setUsouIA] = useState(false);
  const aplicadoRef = useRef(null);
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!rascunhoIA || aplicadoRef.current === rascunhoIA.id) return;
    aplicadoRef.current = rascunhoIA.id;
    setTexto((atual) => (atual.trim() ? `${atual.trim()}\n\n${rascunhoIA.texto}` : rascunhoIA.texto));
    setUsouIA(true);
  }, [rascunhoIA]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!texto.trim()) {
      setErro('Escreva a anotação.');
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      await onSalvar(texto);
    } catch (err) {
      setErro(err.message);
      setSalvando(false);
    }
  }

  return (
    <form className="an-nova" onSubmit={handleSubmit}>
      <label htmlFor="an-nova-texto" className="an-nova-titulo">Nova anotação</label>
      <textarea
        id="an-nova-texto"
        rows={5}
        maxLength={5000}
        autoFocus
        placeholder="Queixa, exame físico, conduta, orientações..."
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
      />
      {usouIA && (
        <div className="an-nova-ia">
          Resumo gerado por IA a partir da gravação. Revise e corrija antes de salvar.
        </div>
      )}
      <div className="an-nova-dica">
        A data e a hora são registradas automaticamente
        {doAgendamento ? ' e a anotação fica ligada à consulta da agenda.' : '.'}
      </div>
      {erro && <div className="an-erro">{erro}</div>}
      <div className="an-acoes-form">
        <button type="button" className="an-btn" onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="an-btn an-btn-primario" disabled={salvando}>
          {salvando ? 'Salvando...' : 'Salvar anotação'}
        </button>
      </div>
    </form>
  );
}
