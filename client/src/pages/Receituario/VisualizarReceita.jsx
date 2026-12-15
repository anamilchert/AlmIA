import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Printer } from 'lucide-react';
import { getClinicConfig } from '../../api/clinicConfigApi';
import { formatarEndereco } from '../../utils/endereco';
import './Receituario.css';

const TITULOS = { simples: 'Receituário', controle_especial: 'Receita de controle especial' };

function formatarData(valor) {
  return new Date(valor).toLocaleDateString('pt-BR');
}

function Via({ receita, clinica, rotulo = '', retida = false }) {
  const controlado = receita.tipo === 'controle_especial';
  return (
    <section className="rec-doc">
      <header className="rec-doc-topo">
        <div className="rec-doc-clinica">
          <strong>{clinica.nomeClinica}</strong>
          {clinica.endereco && <span>{clinica.endereco}</span>}
          {clinica.telefonePrincipal && <span>{clinica.telefonePrincipal}</span>}
        </div>
        {rotulo && <div className="rec-doc-via">{rotulo}</div>}
      </header>

      <h3 className="rec-doc-titulo">{TITULOS[receita.tipo]}</h3>

      <dl className="rec-doc-dados">
        <div>
          <dt>Paciente</dt>
          <dd>{receita.pacienteNome}</dd>
        </div>
        {formatarEndereco(receita.pacienteEndereco) && (
          <div>
            <dt>Endereço</dt>
            <dd>{formatarEndereco(receita.pacienteEndereco)}</dd>
          </div>
        )}
      </dl>

      <ol className="rec-doc-itens">
        {receita.itens.map((it, i) => (
          <li key={i}>
            <strong>{it.medicamento}</strong>
            {it.quantidade && <span> — {it.quantidade}</span>}
            <p>{it.posologia}</p>
          </li>
        ))}
      </ol>

      {receita.observacoes && <p className="rec-doc-obs">{receita.observacoes}</p>}

      <footer className="rec-doc-rodape">
        <div className="rec-doc-datas">
          Emitida em {formatarData(receita.emitidaEm)}
          {controlado && receita.validadeAte && ` · válida até ${formatarData(receita.validadeAte)}`}
        </div>
        <div className="rec-doc-assinatura">
          <div className="rec-doc-linha" />
          <span>
            {receita.medico}
            {receita.crm && ` · ${receita.crm}`}
          </span>
          <small>Assinatura e carimbo do médico</small>
        </div>
      </footer>

      {retida && (
        <div className="rec-doc-farmacia">
          <div>Comprador: ______________________________ RG: _______________</div>
          <div>Endereço: ____________________________________ Telefone: _______________</div>
          <div>Fornecedor (farmácia): ______________________________ Data: ___/___/______</div>
        </div>
      )}
    </section>
  );
}

export default function VisualizarReceita({ receita, onFechar }) {
  const [clinica, setClinica] = useState({});

  useEffect(() => {
    getClinicConfig()
      .then((config) => setClinica(config.dadosGerais || {}))
      .catch(() => setClinica({}));
  }, []);

  const cancelada = receita.status === 'cancelada';
  const controlado = receita.tipo === 'controle_especial';

  return createPortal(
    <div className="rec-portal">
      <div className="rec-overlay" onClick={onFechar}>
        <div className="rec-modal rec-modal-previa" onClick={(e) => e.stopPropagation()}>
          <div className="rec-head">
            <h2>{TITULOS[receita.tipo]}</h2>
            <button type="button" className="rec-fechar" onClick={onFechar} aria-label="Fechar">
              <X size={18} />
            </button>
          </div>

          <div className="rec-corpo rec-corpo-previa">
            {cancelada && (
              <div className="rec-aviso-cancelada">
                Receita cancelada em {formatarData(receita.canceladaEm)}. Motivo: {receita.motivoCancelamento}
              </div>
            )}

            <div className="rec-folha">
              {controlado ? (
                <>
                  <Via receita={receita} clinica={clinica} rotulo="1ª via — Retida na farmácia" retida />
                  <Via receita={receita} clinica={clinica} rotulo="2ª via — Paciente" />
                </>
              ) : (
                <Via receita={receita} clinica={clinica} />
              )}
            </div>

            <div className="rec-aviso">
              Documento gerado para impressão e registro interno. A validade depende da assinatura e do
              carimbo do médico. Para receitas de controle especial, confirme as exigências da vigilância
              sanitária.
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
              disabled={cancelada}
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
