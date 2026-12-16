import { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Square } from 'lucide-react';
import { transcreverAudio, resumirConsulta } from '../../api/consultaIAApi';

const SEGMENTO_SEGUNDOS = 600;
const MAXIMO_SEGUNDOS = 5400;
const TIPOS = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

function pad(n) {
  return String(n).padStart(2, '0');
}

function formatarTempo(total) {
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

function escolherTipo() {
  if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
  return TIPOS.find((t) => MediaRecorder.isTypeSupported(t)) || '';
}

export default function GravadorConsulta({ onResumo }) {
  const [fase, setFase] = useState('inicio');
  const [consentiu, setConsentiu] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const [etapa, setEtapa] = useState('');
  const [erro, setErro] = useState(null);

  const streamRef = useRef(null);
  const gravadorRef = useRef(null);
  const tipoRef = useRef('');
  const trechosRef = useRef([]);
  const segmentosRef = useRef([]);
  const totalRef = useRef(0);
  const segmentoSegRef = useRef(0);
  const rotacionandoRef = useRef(false);
  const onResumoRef = useRef(onResumo);

  useEffect(() => {
    onResumoRef.current = onResumo;
  });

  function liberarMicrofone() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }

  function iniciarSegmento() {
    const opcoes = { audioBitsPerSecond: 32000 };
    if (tipoRef.current) opcoes.mimeType = tipoRef.current;
    const gravador = new MediaRecorder(streamRef.current, opcoes);
    trechosRef.current = [];
    gravador.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) trechosRef.current.push(e.data);
    };
    gravador.onstop = aoPararSegmento;
    gravador.start();
    gravadorRef.current = gravador;
    segmentoSegRef.current = 0;
  }

  function aoPararSegmento() {
    const tipo = tipoRef.current || gravadorRef.current?.mimeType || 'audio/webm';
    const blob = new Blob(trechosRef.current, { type: tipo });
    if (blob.size > 0) segmentosRef.current.push({ blob, texto: null });

    if (rotacionandoRef.current) {
      rotacionandoRef.current = false;
      iniciarSegmento();
      return;
    }
    liberarMicrofone();
    processar();
  }

  useEffect(() => {
    if (fase !== 'gravando') return undefined;
    const intervalo = setInterval(() => {
      totalRef.current += 1;
      segmentoSegRef.current += 1;
      setSegundos(totalRef.current);

      if (totalRef.current >= MAXIMO_SEGUNDOS) {
        encerrar();
      } else if (segmentoSegRef.current >= SEGMENTO_SEGUNDOS && !rotacionandoRef.current) {
        rotacionandoRef.current = true;
        gravadorRef.current.stop();
      }
    }, 1000);
    return () => clearInterval(intervalo);
  }, [fase]);

  useEffect(() => {
    if (!['gravando', 'pausado', 'processando', 'erro'].includes(fase)) return undefined;
    const avisar = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [fase]);

  useEffect(
    () => () => {
      const gravador = gravadorRef.current;
      if (gravador) {
        gravador.onstop = null;
        if (gravador.state !== 'inactive') gravador.stop();
      }
      liberarMicrofone();
    },
    []
  );

  async function iniciar() {
    setErro(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErro('Este navegador não consegue gravar áudio.');
      return;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErro('Não consegui acessar o microfone. Libere a permissão no navegador.');
      return;
    }
    tipoRef.current = escolherTipo();
    segmentosRef.current = [];
    totalRef.current = 0;
    rotacionandoRef.current = false;
    setSegundos(0);
    iniciarSegmento();
    setFase('gravando');
  }

  function pausar() {
    gravadorRef.current.pause();
    setFase('pausado');
  }

  function retomar() {
    gravadorRef.current.resume();
    setFase('gravando');
  }

  function encerrar() {
    rotacionandoRef.current = false;
    setFase('processando');
    setEtapa('Preparando o áudio...');
    const gravador = gravadorRef.current;
    if (gravador && gravador.state !== 'inactive') gravador.stop();
  }

  async function processar() {
    setErro(null);
    setFase('processando');
    try {
      const segmentos = segmentosRef.current;
      if (!segmentos.length) throw new Error('Não ouvi nada na gravação.');

      for (const segmento of segmentos) {
        if (segmento.texto === null) {
          setEtapa('Transcrevendo a conversa...');
          segmento.texto = await transcreverAudio(segmento.blob);
        }
      }

      const transcricao = segmentos.map((s) => s.texto).filter(Boolean).join('\n').trim();
      if (!transcricao) throw new Error('Não ouvi nada na gravação.');

      setEtapa('Resumindo o que é mais importante...');
      const resumo = await resumirConsulta(transcricao);

      segmentosRef.current = [];
      setConsentiu(false);
      setFase('inicio');
      onResumoRef.current(resumo);
    } catch (err) {
      setErro(err.message);
      setFase('erro');
    }
  }

  function descartar() {
    segmentosRef.current = [];
    setErro(null);
    setConsentiu(false);
    setFase('inicio');
  }

  if (fase === 'inicio') {
    return (
      <div className="grav">
        <button type="button" className="grav-btn" onClick={() => setFase('consentimento')}>
          <Mic size={14} /> Gravar consulta
        </button>
      </div>
    );
  }

  if (fase === 'consentimento') {
    return (
      <div className="grav grav-caixa">
        <p className="grav-texto">
          A IA ouve a conversa e prepara um resumo com o que é mais importante, para você revisar e salvar na
          anotação. O áudio e a conversa não ficam guardados: só o resumo que você salvar.
        </p>
        <label className="grav-consentimento">
          <input type="checkbox" checked={consentiu} onChange={(e) => setConsentiu(e.target.checked)} />
          O paciente foi avisado e concordou com a gravação
        </label>
        {erro && <div className="an-erro">{erro}</div>}
        <div className="grav-acoes">
          <button type="button" className="an-btn" onClick={descartar}>Cancelar</button>
          <button type="button" className="an-btn an-btn-primario" disabled={!consentiu} onClick={iniciar}>
            <Mic size={14} /> Iniciar gravação
          </button>
        </div>
      </div>
    );
  }

  if (fase === 'gravando' || fase === 'pausado') {
    return (
      <div className="grav grav-caixa grav-linha">
        <span className={`grav-estado ${fase === 'gravando' ? 'ativo' : ''}`}>
          <span className="grav-ponto" />
          {fase === 'gravando' ? 'Gravando' : 'Pausado'}
        </span>
        <span className="grav-tempo">{formatarTempo(segundos)}</span>
        <span className="grav-acoes">
          {fase === 'gravando' ? (
            <button type="button" className="an-btn" onClick={pausar}>
              <Pause size={14} /> Pausar
            </button>
          ) : (
            <button type="button" className="an-btn" onClick={retomar}>
              <Play size={14} /> Retomar
            </button>
          )}
          <button type="button" className="an-btn an-btn-primario" onClick={encerrar}>
            <Square size={13} /> Encerrar e resumir
          </button>
        </span>
      </div>
    );
  }

  if (fase === 'processando') {
    return (
      <div className="grav grav-caixa" role="status">
        <span className="grav-texto">{etapa}</span>
      </div>
    );
  }

  return (
    <div className="grav grav-caixa">
      <div className="an-erro">{erro}</div>
      <div className="grav-acoes">
        <button type="button" className="an-btn" onClick={descartar}>Descartar gravação</button>
        <button type="button" className="an-btn an-btn-primario" onClick={processar}>Tentar de novo</button>
      </div>
    </div>
  );
}
