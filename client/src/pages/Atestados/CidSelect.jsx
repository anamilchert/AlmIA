import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { buscarCid } from '../../api/cidApi';
import '../Receituario/Receituario.css';
import './Atestados.css';

const ATRASO_BUSCA = 250;
const REGEX_CODIGO = /^[A-Za-z]\d{2}(\.\d{1,2})?$/;

export default function CidSelect({ value, onChange }) {
  const [selecionado, setSelecionado] = useState(value ? { codigo: value, descricao: '' } : null);
  const [consulta, setConsulta] = useState('');
  const [aberto, setAberto] = useState(false);
  const [resultados, setResultados] = useState([]);
  const [recomendados, setRecomendados] = useState(true);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [ativo, setAtivo] = useState(-1);
  const pedido = useRef(0);

  useEffect(() => {
    if (!aberto || selecionado) return undefined;
    const numero = ++pedido.current;
    const espera = consulta.trim() ? ATRASO_BUSCA : 0;
    const timer = setTimeout(() => {
      setCarregando(true);
      setErro(null);
      buscarCid(consulta)
        .then((dados) => {
          if (numero !== pedido.current) return;
          setResultados(dados.resultados || []);
          setRecomendados(Boolean(dados.recomendados));
          setAtivo(-1);
        })
        .catch((err) => {
          if (numero === pedido.current) setErro(err.message);
        })
        .finally(() => {
          if (numero === pedido.current) setCarregando(false);
        });
    }, espera);
    return () => clearTimeout(timer);
  }, [consulta, aberto, selecionado]);

  const textoLivre = consulta.trim().toUpperCase();
  const podeUsarLivre =
    REGEX_CODIGO.test(textoLivre) && !resultados.some((c) => c.codigo === textoLivre);

  const opcoes = [
    ...resultados,
    ...(podeUsarLivre ? [{ codigo: textoLivre, descricao: '', livre: true }] : [])
  ];

  function escolher(cid) {
    setSelecionado({ codigo: cid.codigo, descricao: cid.descricao });
    onChange(cid.codigo);
    setConsulta('');
    setAberto(false);
  }

  function limpar() {
    setSelecionado(null);
    onChange('');
    setAberto(true);
  }

  function aoTeclar(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAtivo((i) => Math.min(i + 1, opcoes.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAtivo((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (aberto && opcoes[ativo]) escolher(opcoes[ativo]);
    } else if (e.key === 'Escape' && aberto) {
      e.stopPropagation();
      setAberto(false);
    }
  }

  if (selecionado) {
    return (
      <div className="rec-escolhido cid-escolhido">
        <span>
          <strong>{selecionado.codigo}</strong>
          {selecionado.descricao && ` — ${selecionado.descricao}`}
        </span>
        <button type="button" className="rec-link" onClick={limpar} aria-label="Trocar CID">
          <X size={13} /> Trocar
        </button>
      </div>
    );
  }

  return (
    <div className="rec-busca cid-busca">
      <div className="rec-busca-input">
        <Search size={15} strokeWidth={1.8} />
        <input
          role="combobox"
          aria-expanded={aberto}
          aria-controls="cid-lista"
          aria-label="Buscar CID"
          placeholder="Digite a doença ou o código (ex.: lombar, M54.5)"
          value={consulta}
          onFocus={() => setAberto(true)}
          onChange={(e) => {
            setConsulta(e.target.value);
            setAberto(true);
          }}
          onKeyDown={aoTeclar}
          autoComplete="off"
        />
      </div>

      {aberto && (
        <div className="rec-busca-lista cid-lista" id="cid-lista" role="listbox">
          {!erro && !carregando && opcoes.length > 0 && (
            <div className="cid-cabecalho">{recomendados ? 'Mais usados' : 'Resultados'}</div>
          )}
          {erro && <div className="rec-busca-vazio">{erro}</div>}
          {carregando && opcoes.length === 0 && <div className="rec-busca-vazio">Buscando...</div>}
          {!erro && !carregando && opcoes.length === 0 && (
            <div className="rec-busca-vazio">Nenhum CID encontrado.</div>
          )}
          {opcoes.map((cid, i) => (
            <button
              type="button"
              role="option"
              aria-selected={i === ativo}
              key={cid.codigo + (cid.livre ? '-livre' : '')}
              className={`rec-busca-opcao cid-opcao ${i === ativo ? 'ativa' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => escolher(cid)}
            >
              <strong>{cid.codigo}</strong>
              <span>{cid.livre ? `Usar "${cid.codigo}" mesmo assim` : cid.descricao}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
