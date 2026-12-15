import { useEffect, useRef, useState } from 'react';
import { buscarCep } from '../../api/cepApi';
import { ENDERECO_VAZIO, UFS, mascararCep } from '../../utils/endereco';
import './EnderecoFields.css';

export default function EnderecoFields({ value, onChange, idPrefix = 'end', obrigatorio = false, compacto = false }) {
  const endereco = { ...ENDERECO_VAZIO, ...(value || {}) };
  const [status, setStatus] = useState(null);
  const enderecoRef = useRef(endereco);
  const consultaRef = useRef(0);
  const numeroRef = useRef(null);

  enderecoRef.current = endereco;

  useEffect(() => () => {
    consultaRef.current += 1;
  }, []);

  function mudar(campo, valor) {
    onChange({ ...enderecoRef.current, [campo]: valor });
  }

  async function mudarCep(texto) {
    const cep = mascararCep(texto);
    mudar('cep', cep);
    consultaRef.current += 1;
    const consulta = consultaRef.current;

    if (cep.replace(/\D/g, '').length < 8) {
      setStatus(null);
      return;
    }

    setStatus({ tipo: 'buscando', texto: 'Buscando CEP...' });
    try {
      const achado = await buscarCep(cep);
      if (consulta !== consultaRef.current) return;
      if (!achado) {
        setStatus({ tipo: 'aviso', texto: 'CEP não encontrado. Preencha o endereço manualmente.' });
        return;
      }
      onChange({ ...enderecoRef.current, ...achado, cep });
      setStatus({ tipo: 'ok', texto: 'Endereço preenchido pelo CEP.' });
      if (numeroRef.current) numeroRef.current.focus();
    } catch {
      if (consulta !== consultaRef.current) return;
      setStatus({ tipo: 'aviso', texto: 'Não foi possível consultar o CEP agora. Preencha manualmente.' });
    }
  }

  const exigido = obrigatorio ? 'end-obrigatorio' : '';

  return (
    <div className={`end-grid ${compacto ? 'end-compacto' : ''}`}>
      <div className="end-campo end-cep">
        <label htmlFor={`${idPrefix}-cep`}>CEP</label>
        <input
          id={`${idPrefix}-cep`}
          inputMode="numeric"
          autoComplete="postal-code"
          placeholder="00000-000"
          value={endereco.cep}
          onChange={(e) => mudarCep(e.target.value)}
        />
      </div>
      <div className="end-status" role="status" aria-live="polite">
        {status && <span className={`end-status-${status.tipo}`}>{status.texto}</span>}
      </div>

      <div className="end-campo end-rua">
        <label htmlFor={`${idPrefix}-rua`} className={exigido}>Rua</label>
        <input
          id={`${idPrefix}-rua`}
          maxLength={150}
          value={endereco.rua}
          onChange={(e) => mudar('rua', e.target.value)}
        />
      </div>
      <div className="end-campo end-numero">
        <label htmlFor={`${idPrefix}-numero`} className={exigido}>Número</label>
        <input
          id={`${idPrefix}-numero`}
          ref={numeroRef}
          maxLength={20}
          value={endereco.numero}
          onChange={(e) => mudar('numero', e.target.value)}
        />
      </div>

      <div className="end-campo end-complemento">
        <label htmlFor={`${idPrefix}-complemento`}>Complemento</label>
        <input
          id={`${idPrefix}-complemento`}
          maxLength={80}
          placeholder="Apto, bloco, sala..."
          value={endereco.complemento}
          onChange={(e) => mudar('complemento', e.target.value)}
        />
      </div>
      <div className="end-campo end-bairro">
        <label htmlFor={`${idPrefix}-bairro`}>Bairro</label>
        <input
          id={`${idPrefix}-bairro`}
          maxLength={80}
          value={endereco.bairro}
          onChange={(e) => mudar('bairro', e.target.value)}
        />
      </div>

      <div className="end-campo end-cidade">
        <label htmlFor={`${idPrefix}-cidade`} className={exigido}>Cidade</label>
        <input
          id={`${idPrefix}-cidade`}
          maxLength={80}
          value={endereco.cidade}
          onChange={(e) => mudar('cidade', e.target.value)}
        />
      </div>
      <div className="end-campo end-estado">
        <label htmlFor={`${idPrefix}-estado`} className={exigido}>Estado</label>
        <select
          id={`${idPrefix}-estado`}
          value={endereco.estado}
          onChange={(e) => mudar('estado', e.target.value)}
        >
          <option value="">UF</option>
          {UFS.map((uf) => (
            <option key={uf} value={uf}>{uf}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
