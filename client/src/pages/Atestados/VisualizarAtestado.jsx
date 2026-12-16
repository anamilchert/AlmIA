import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer } from 'lucide-react';
import { getClinicConfig } from '../../api/clinicConfigApi';
import { TITULO_ATESTADO } from '../../utils/atestado';
import '../Receituario/Receituario.css';
import './Atestados.css';

function formatarData(valor) {
  return new Date(valor).toLocaleDateString('pt-BR');
}

export default function VisualizarAtestado({ atestado, onFechar }) {
  const [clinica, setClinica] = useState({});

  useEffect(() => {
    getClinicConfig()
      .then((config) => setClinica(config.dadosGerais || {}))
      .catch(() => setClinica({}));
  }, []);

  const cancelado = atestado.status === 'cancelado';
  const titulo = TITULO_ATESTADO[atestado.tipo] || 'Atestado';

  return createPortal(
    <div className="rec-portal">
      <div className="rec-overlay" onClick={onFechar}>
        <div className="rec-modal rec-modal-previa" onClick={(e) => e.stopPropagation()}>
          <div className="rec-head">
            <h2>{titulo}</h2>
            <button type="button" className="rec-fechar" onClick={onFechar} aria-label="Fechar">
              <X size={18} />
            </button>
          </div>

          <div className="rec-corpo rec-corpo-previa">
            {cancelado && (
              <div className="rec-aviso-cancelada">
                Atestado cancelado em {formatarData(atestado.canceladoEm)}. Motivo: {atestado.motivoCancelamento}
              </div>
            )}

            <div className="rec-folha">
              <section className="rec-doc">
                <header className="rec-doc-topo">
                  <div className="rec-doc-clinica">
                    <strong>{clinica.nomeClinica}</strong>
                    {clinica.endereco && <span>{clinica.endereco}</span>}
                    {clinica.telefonePrincipal && <span>{clinica.telefonePrincipal}</span>}
                  </div>
                </header>

                <h3 className="rec-doc-titulo">{titulo}</h3>

                <p className="ate-doc-texto">{atestado.texto}</p>

                {atestado.cid && <p className="ate-doc-cid">CID: {atestado.cid}</p>}

                <footer className="rec-doc-rodape">
                  <div className="rec-doc-datas">Emitido em {formatarData(atestado.emitidoEm)}</div>
                  <div className="rec-doc-assinatura">
                    <div className="rec-doc-linha" />
                    <span>
                      {atestado.medico}
                      {atestado.crm && ` · ${atestado.crm}`}
                    </span>
                    <small>Assinatura e carimbo do médico</small>
                  </div>
                </footer>
              </section>
            </div>

            <div className="rec-aviso">
              Documento gerado para impressão e registro interno. A validade depende da assinatura e do
              carimbo do médico.
            </div>
          </div>

          <div className="rec-rodape">
            <button type="button" className="rec-btn" onClick={onFechar}>
              Fechar
            </button>
            <button
              type="button"
              className="rec-btn rec-btn-primario"
              onClick={() => window.print()}
              disabled={cancelado}
            >
              <Printer size={14} strokeWidth={2} /> Imprimir
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
