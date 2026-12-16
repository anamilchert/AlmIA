jest.mock('../../src/services/consultaIAService', () => ({
  transcreverAudio: jest.fn(),
  resumirConsulta: jest.fn(),
}));

const { transcreverAudio, resumirConsulta } = require('../../src/services/consultaIAService');
const { transcrever, resumir } = require('../../src/controllers/consultaIAController');

function criarRes() {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
}

let erroSpy;
beforeEach(() => {
  jest.resetAllMocks();
  erroSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => erroSpy.mockRestore());

const arquivo = (extra = {}) => ({ buffer: Buffer.from('abc'), mimetype: 'audio/webm', ...extra });

describe('transcrever', () => {
  it('transcreve o áudio recebido', async () => {
    transcreverAudio.mockResolvedValue('dor no joelho');
    const res = criarRes();
    await transcrever({ file: arquivo() }, res);
    expect(transcreverAudio).toHaveBeenCalledWith({ buffer: Buffer.from('abc'), mimetype: 'audio/webm' });
    expect(res.json).toHaveBeenCalledWith({ texto: 'dor no joelho' });
  });

  it('retorna 400 sem arquivo ou com arquivo vazio', async () => {
    const res = criarRes();
    await transcrever({}, res);
    expect(res.status).toHaveBeenCalledWith(400);

    const res2 = criarRes();
    await transcrever({ file: arquivo({ buffer: Buffer.alloc(0) }) }, res2);
    expect(res2.status).toHaveBeenCalledWith(400);
    expect(transcreverAudio).not.toHaveBeenCalled();
  });

  it('retorna 400 quando o arquivo não é áudio', async () => {
    const res = criarRes();
    await transcrever({ file: arquivo({ mimetype: 'image/png' }) }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ erro: 'O arquivo enviado não é um áudio.' });
  });

  it.each([
    [401, 'A chave da OpenAI foi recusada. Confira OPENAI_API_KEY no servidor.'],
    [404, 'O modelo ou o serviço de áudio não está disponível na OpenAI configurada.'],
    [429, 'O limite de uso da OpenAI foi atingido. Tente de novo em instantes.'],
    [400, 'A OpenAI não aceitou esse áudio.'],
  ])('explica a falha %s da OpenAI e registra o detalhe no log', async (status, mensagem) => {
    transcreverAudio.mockRejectedValue(Object.assign(new Error('detalhe'), { status, code: 'x' }));
    const res = criarRes();
    await transcrever({ file: arquivo() }, res);
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({ erro: mensagem });
    expect(erroSpy.mock.calls[0][1]).toBe(`status=${status} code=x detalhe`);
  });

  it.each(['Connection error.', 'Request timed out.'])('explica a falha de conexão "%s" e registra a causa', async (texto) => {
    const causa = Object.assign(new Error('getaddrinfo ENOTFOUND api.openai.com'), { code: 'ENOTFOUND' });
    transcreverAudio.mockRejectedValue(Object.assign(new Error(texto), { cause: causa }));
    const res = criarRes();
    await transcrever({ file: arquivo() }, res);
    expect(res.json).toHaveBeenCalledWith({
      erro: 'O servidor não conseguiu falar com a OpenAI. Confira a internet do servidor e o OPENAI_BASE_URL.',
    });
    expect(erroSpy.mock.calls[0][1]).toBe(`status=- code=- ${texto} causa=ENOTFOUND getaddrinfo ENOTFOUND api.openai.com`);
  });

  it('registra a cadeia inteira de causas de um fetch failed', async () => {
    const fundo = Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' });
    const meio = Object.assign(new TypeError('fetch failed'), { cause: fundo });
    transcreverAudio.mockRejectedValue(Object.assign(new Error('Connection error.'), { cause: meio }));
    const res = criarRes();
    await transcrever({ file: arquivo() }, res);
    expect(erroSpy.mock.calls[0][1]).toBe('status=- code=- Connection error. causa=TypeError fetch failed <- ECONNRESET read ECONNRESET');
  });

  it('retorna 502 sem vazar o texto do erro quando a IA falha', async () => {
    transcreverAudio.mockRejectedValue(new Error('chave inválida sk-123'));
    const res = criarRes();
    await transcrever({ file: arquivo() }, res);
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({ erro: 'Não foi possível transcrever o áudio agora.' });
  });
});

describe('resumir', () => {
  it('devolve o resumo da transcrição', async () => {
    resumirConsulta.mockResolvedValue('Queixa principal: dor.');
    const res = criarRes();
    await resumir({ body: { transcricao: '  conversa  ' } }, res);
    expect(resumirConsulta).toHaveBeenCalledWith('conversa');
    expect(res.json).toHaveBeenCalledWith({ resumo: 'Queixa principal: dor.' });
  });

  it('retorna 400 sem transcrição', async () => {
    const res = criarRes();
    await resumir({ body: { transcricao: '   ' } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    const res2 = criarRes();
    await resumir({}, res2);
    expect(res2.status).toHaveBeenCalledWith(400);
    expect(resumirConsulta).not.toHaveBeenCalled();
  });

  it('retorna 400 quando a transcrição é longa demais', async () => {
    const res = criarRes();
    await resumir({ body: { transcricao: 'a'.repeat(150001) } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ erro: 'A gravação é longa demais para resumir.' });
  });

  it('retorna 422 quando não há conteúdo clínico', async () => {
    resumirConsulta.mockResolvedValue('');
    const res = criarRes();
    await resumir({ body: { transcricao: 'bom dia' } }, res);
    expect(res.status).toHaveBeenCalledWith(422);
  });

  it('retorna 502 quando a IA falha', async () => {
    resumirConsulta.mockRejectedValue(new Error('timeout'));
    const res = criarRes();
    await resumir({ body: { transcricao: 'conversa' } }, res);
    expect(res.status).toHaveBeenCalledWith(502);
    expect(res.json).toHaveBeenCalledWith({ erro: 'Não foi possível resumir a consulta agora.' });
  });
});
