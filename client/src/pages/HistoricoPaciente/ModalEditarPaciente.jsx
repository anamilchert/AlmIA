import { useState } from 'react';
import { X } from 'lucide-react';
import { atualizarPaciente } from '../../api/pacienteApi';
import EnderecoFields from '../../Components/EnderecoFields/EnderecoFields';
import { ENDERECO_VAZIO, normalizarEndereco } from '../../utils/endereco';
import './ModalEditarPaciente.css';

function dataParaInput(valor) {
  if (!valor) return '';
  const data = new Date(valor);
  return Number.isNaN(data.getTime()) ? '' : data.toISOString().slice(0, 10);
}

export default function ModalEditarPaciente({ paciente, onFechar, onSalvo }) {
  const [form, setForm] = useState({
    nome: paciente.nome || '',
    dataNascimento: dataParaInput(paciente.dataNascimento),
    telefone: paciente.telefone || '',
    email: paciente.email || '',
    cpf: paciente.cpf || '',
    endereco: { ...ENDERECO_VAZIO, ...normalizarEndereco(paciente.endereco) },
    operadora: paciente.planoSaude?.operadora || '',
    carteirinha: paciente.planoSaude?.carteirinha || '',
    validade: paciente.planoSaude?.validade || '',
    observacoesInternas: paciente.observacoesInternas || '',
  });
  const [erro, setErro] = useState(null);
  const [salvando, setSalvando] = useState(false);

  function mudar(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.nome.trim()) {
      setErro('Informe o nome do paciente.');
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const atualizado = await atualizarPaciente(paciente._id, {
        nome: form.nome,
        dataNascimento: form.dataNascimento,
        telefone: form.telefone,
        email: form.email,
        cpf: form.cpf,
        endereco: normalizarEndereco(form.endereco),
        planoSaude: {
          operadora: form.operadora,
          carteirinha: form.carteirinha,
          validade: form.validade,
        },
        observacoesInternas: form.observacoesInternas,
      });
      onSalvo(atualizado);
    } catch (err) {
      setErro(err.message);
      setSalvando(false);
    }
  }

  return (
    <div className="pe-overlay" onClick={onFechar}>
      <form className="pe-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="pe-head">
          <h2>Editar paciente</h2>
          <button type="button" className="pe-fechar" onClick={onFechar} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="pe-corpo">
          <section className="pe-secao">
            <h3>Dados pessoais</h3>
            <div className="pe-grid">
              <div className="pe-campo pe-cheio">
                <label htmlFor="pe-nome">Nome completo</label>
                <input id="pe-nome" maxLength={120} value={form.nome}
                  onChange={(e) => mudar('nome', e.target.value)} autoFocus />
              </div>
              <div className="pe-campo">
                <label htmlFor="pe-nascimento">Data de nascimento</label>
                <input id="pe-nascimento" type="date" value={form.dataNascimento}
                  onChange={(e) => mudar('dataNascimento', e.target.value)} />
              </div>
              <div className="pe-campo">
                <label htmlFor="pe-telefone">Telefone</label>
                <input id="pe-telefone" maxLength={30} placeholder="5547999999999" value={form.telefone}
                  onChange={(e) => mudar('telefone', e.target.value)} />
              </div>
              <div className="pe-campo">
                <label htmlFor="pe-email">E-mail</label>
                <input id="pe-email" type="email" maxLength={120} value={form.email}
                  onChange={(e) => mudar('email', e.target.value)} />
              </div>
              <div className="pe-campo">
                <label htmlFor="pe-cpf">CPF</label>
                <input id="pe-cpf" maxLength={20} placeholder="000.000.000-00" value={form.cpf}
                  onChange={(e) => mudar('cpf', e.target.value)} />
              </div>
            </div>
          </section>

          <section className="pe-secao">
            <h3>Endereço</h3>
            <EnderecoFields idPrefix="pe-end" value={form.endereco}
              onChange={(endereco) => mudar('endereco', endereco)} />
          </section>

          <section className="pe-secao">
            <h3>Plano de saúde</h3>
            <div className="pe-grid pe-grid3">
              <div className="pe-campo">
                <label htmlFor="pe-operadora">Operadora</label>
                <input id="pe-operadora" maxLength={80} value={form.operadora}
                  onChange={(e) => mudar('operadora', e.target.value)} />
              </div>
              <div className="pe-campo">
                <label htmlFor="pe-carteirinha">Carteirinha</label>
                <input id="pe-carteirinha" maxLength={80} value={form.carteirinha}
                  onChange={(e) => mudar('carteirinha', e.target.value)} />
              </div>
              <div className="pe-campo">
                <label htmlFor="pe-validade">Validade</label>
                <input id="pe-validade" maxLength={20} placeholder="MM/AAAA" value={form.validade}
                  onChange={(e) => mudar('validade', e.target.value)} />
              </div>
            </div>
          </section>

          <section className="pe-secao">
            <h3>Observações internas</h3>
            <div className="pe-campo">
              <label htmlFor="pe-obs" className="pe-sr">Observações internas</label>
              <textarea id="pe-obs" rows={3} maxLength={2000} value={form.observacoesInternas}
                onChange={(e) => mudar('observacoesInternas', e.target.value)} />
            </div>
          </section>

          {erro && <div className="pe-erro">{erro}</div>}
        </div>

        <div className="pe-rodape">
          <button type="button" className="pe-btn" onClick={onFechar}>Cancelar</button>
          <button type="submit" className="pe-btn pe-btn-primario" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </div>
      </form>
    </div>
  );
}
