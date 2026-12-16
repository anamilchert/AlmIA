import { useState } from 'react';
import { X, Lock } from 'lucide-react';
import { criarBloqueio } from '../../api/bloqueioApi';
import './ModalAgendamento.css';

function pad(n) {
  return String(n).padStart(2, '0');
}

function hojeChave() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const PERIODOS = [
  { id: 'manha', label: 'Manhã', inicio: '07:00', fim: '12:00' },
  { id: 'tarde', label: 'Tarde', inicio: '13:00', fim: '18:00' }
];

export default function ModalBloqueio({ dataInicial, onFechar, onSalvo }) {
  const hoje = hojeChave();
  const [inicio, setInicio] = useState(dataInicial && dataInicial >= hoje ? dataInicial : hoje);
  const [variosDias, setVariosDias] = useState(false);
  const [fim, setFim] = useState('');
  const [diaInteiro, setDiaInteiro] = useState(true);
  const [horaInicio, setHoraInicio] = useState('13:00');
  const [horaFim, setHoraFim] = useState('18:00');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  function escolherPeriodo(periodo) {
    setHoraInicio(periodo.inicio);
    setHoraFim(periodo.fim);
  }

  async function handleSalvar(e) {
    e.preventDefault();
    const fimFinal = variosDias && fim ? fim : inicio;
    if (!inicio) return setErro('Escolha o dia.');
    if (fimFinal < inicio) return setErro('A data final não pode ser antes da inicial.');
    if (!diaInteiro) {
      if (!horaInicio || !horaFim) return setErro('Informe o horário de início e de fim.');
      if (horaFim <= horaInicio) return setErro('O horário final precisa ser depois do inicial.');
    }

    setErro(null);
    setSalvando(true);
    try {
      const novo = await criarBloqueio({
        inicio,
        fim: fimFinal,
        horaInicio: diaInteiro ? '' : horaInicio,
        horaFim: diaInteiro ? '' : horaFim,
        motivo: motivo.trim()
      });
      onSalvo(novo);
    } catch (err) {
      setErro(err.message);
      setSalvando(false);
    }
  }

  return (
    <div className="mdl-overlay" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <form className="mdl mdl-pequeno" onSubmit={handleSalvar}>
        <div className="mdl-head">
          <h2>Bloquear agenda</h2>
          <button type="button" className="mdl-fechar" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="mdl-corpo">
          <div className="mdl-linha">
            <label className="mdl-campo">
              <span>{variosDias ? 'De' : 'Dia'}</span>
              <input
                type="date"
                aria-label={variosDias ? 'Primeiro dia' : 'Dia'}
                value={inicio}
                min={hoje}
                onChange={(e) => setInicio(e.target.value)}
              />
            </label>
            {variosDias && (
              <label className="mdl-campo">
                <span>Até</span>
                <input
                  type="date"
                  aria-label="Último dia"
                  value={fim}
                  min={inicio || hoje}
                  onChange={(e) => setFim(e.target.value)}
                />
              </label>
            )}
          </div>

          <label className="bloq-opcao">
            <input
              type="checkbox"
              checked={variosDias}
              onChange={(e) => { setVariosDias(e.target.checked); setFim(''); }}
            />
            Vários dias (férias, recesso)
          </label>

          <div className="mdl-campo">
            <span>O que fica bloqueado</span>
            <div className="bloq-escolha" role="radiogroup" aria-label="Quanto do dia bloquear">
              <label className={`bloq-radio ${diaInteiro ? 'ativo' : ''}`}>
                <input type="radio" name="parte" checked={diaInteiro} onChange={() => setDiaInteiro(true)} />
                Dia inteiro
              </label>
              <label className={`bloq-radio ${!diaInteiro ? 'ativo' : ''}`}>
                <input type="radio" name="parte" checked={!diaInteiro} onChange={() => setDiaInteiro(false)} />
                Só um horário
              </label>
            </div>
          </div>

          {!diaInteiro && (
            <>
              <div className="bloq-periodos">
                {PERIODOS.map((p) => (
                  <button key={p.id} type="button" className="bloq-chip" onClick={() => escolherPeriodo(p)}>
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="mdl-linha">
                <label className="mdl-campo">
                  <span>Das</span>
                  <input type="time" aria-label="Horário inicial" value={horaInicio}
                    onChange={(e) => setHoraInicio(e.target.value)} />
                </label>
                <label className="mdl-campo">
                  <span>Às</span>
                  <input type="time" aria-label="Horário final" value={horaFim}
                    onChange={(e) => setHoraFim(e.target.value)} />
                </label>
              </div>
            </>
          )}

          <label className="mdl-campo">
            <span>Motivo (opcional)</span>
            <input
              type="text"
              aria-label="Motivo"
              maxLength={120}
              placeholder="Ex.: férias, feriado, cirurgia"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </label>

          <div className="mdl-dica">
            Consultas que já estão marcadas nesse período continuam na agenda.
          </div>

          {erro && <div className="mdl-erro">{erro}</div>}
        </div>

        <div className="mdl-rodape">
          <button type="button" className="mdl-btn" onClick={onFechar}>Cancelar</button>
          <button type="submit" className="mdl-btn mdl-btn-primario" disabled={salvando}>
            <Lock size={13} /> {salvando ? 'Bloqueando...' : 'Bloquear'}
          </button>
        </div>
      </form>
    </div>
  );
}
