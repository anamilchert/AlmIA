import { useState } from 'react';

export default function NovaAnotacao({ doAgendamento = false, onSalvar, onCancelar }) {
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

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
