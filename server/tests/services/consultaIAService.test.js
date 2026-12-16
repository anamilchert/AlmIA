const mockTranscribe = jest.fn();
const mockChat = jest.fn();
const mockToFile = jest.fn();

jest.mock('openai', () => {
  const OpenAI = jest.fn().mockImplementation(() => ({
    audio: { transcriptions: { create: (...args) => mockTranscribe(...args) } },
    chat: { completions: { create: (...args) => mockChat(...args) } },
  }));
  OpenAI.toFile = (...args) => mockToFile(...args);
  return OpenAI;
});

function carregar() {
  return require('../../src/services/consultaIAService');
}

const resposta = (content) => ({ choices: [{ message: { content } }] });

beforeEach(() => {
  jest.resetModules();
  mockTranscribe.mockReset();
  mockChat.mockReset();
  mockToFile.mockReset().mockImplementation(async (buffer, nome, opcoes) => ({ buffer, nome, opcoes }));
  delete process.env.OPENAI_MODEL_TRANSCRICAO;
  delete process.env.OPENAI_MODEL_RESUMO;
  delete process.env.OPENAI_MODEL_CONVERSA;
  process.env.OPENAI_API_KEY = 'chave-teste';
});

describe('extensaoDe', () => {
  it('descobre a extensão pelo tipo, ignorando os codecs', () => {
    const { extensaoDe } = carregar();
    expect(extensaoDe('audio/webm;codecs=opus')).toBe('webm');
    expect(extensaoDe('audio/mp4')).toBe('mp4');
    expect(extensaoDe('audio/ogg')).toBe('ogg');
    expect(extensaoDe('audio/mpeg')).toBe('mp3');
    expect(extensaoDe('audio/x-wav')).toBe('wav');
  });

  it('usa webm quando o tipo é desconhecido ou falta', () => {
    const { extensaoDe } = carregar();
    expect(extensaoDe('audio/qualquer')).toBe('webm');
    expect(extensaoDe(undefined)).toBe('webm');
  });
});

describe('transcreverAudio', () => {
  it('envia o áudio em português e devolve o texto sem espaços sobrando', async () => {
    mockTranscribe.mockResolvedValue({ text: '  Estou com dor no joelho.  ' });
    const { transcreverAudio } = carregar();
    const buffer = Buffer.from('audio');

    await expect(transcreverAudio({ buffer, mimetype: 'audio/webm;codecs=opus' })).resolves.toBe(
      'Estou com dor no joelho.'
    );

    expect(mockToFile).toHaveBeenCalledWith(buffer, 'consulta.webm', { type: 'audio/webm' });
    const [args, opcoes] = mockTranscribe.mock.calls[0];
    expect(args.model).toBe('gpt-4o-mini-transcribe');
    expect(args.language).toBe('pt');
    expect(args.file.nome).toBe('consulta.webm');
    expect(opcoes).toMatchObject({ maxRetries: 1 });
  });

  it('usa o modelo definido no ambiente', async () => {
    process.env.OPENAI_MODEL_TRANSCRICAO = 'whisper-1';
    mockTranscribe.mockResolvedValue({ text: 'ok' });
    const { transcreverAudio } = carregar();
    await transcreverAudio({ buffer: Buffer.from('a'), mimetype: 'audio/mp4' });
    expect(mockTranscribe.mock.calls[0][0].model).toBe('whisper-1');
    expect(mockToFile.mock.calls[0][1]).toBe('consulta.mp4');
  });

  it('devolve texto vazio quando a resposta não traz texto', async () => {
    mockTranscribe.mockResolvedValue({});
    const { transcreverAudio } = carregar();
    await expect(transcreverAudio({ buffer: Buffer.from('a'), mimetype: 'audio/webm' })).resolves.toBe('');
  });

  it('tenta o whisper-1 quando o modelo de transcrição não existe', async () => {
    const erroSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockTranscribe
      .mockRejectedValueOnce(Object.assign(new Error('model not found'), { status: 404 }))
      .mockResolvedValueOnce({ text: 'ok' });
    const { transcreverAudio } = carregar();

    await expect(transcreverAudio({ buffer: Buffer.from('a'), mimetype: 'audio/webm' })).resolves.toBe('ok');

    expect(mockTranscribe.mock.calls[0][0].model).toBe('gpt-4o-mini-transcribe');
    expect(mockTranscribe.mock.calls[1][0].model).toBe('whisper-1');
    erroSpy.mockRestore();
  });

  it('não repete a chamada quando o whisper-1 já era o modelo', async () => {
    process.env.OPENAI_MODEL_TRANSCRICAO = 'whisper-1';
    mockTranscribe.mockRejectedValue(Object.assign(new Error('nao existe'), { status: 404 }));
    const { transcreverAudio } = carregar();

    await expect(transcreverAudio({ buffer: Buffer.from('a'), mimetype: 'audio/webm' })).rejects.toThrow('nao existe');
    expect(mockTranscribe).toHaveBeenCalledTimes(1);
  });

  it('não tenta outro modelo em erros que não são 404', async () => {
    mockTranscribe.mockRejectedValue(Object.assign(new Error('chave'), { status: 401 }));
    const { transcreverAudio } = carregar();

    await expect(transcreverAudio({ buffer: Buffer.from('a'), mimetype: 'audio/webm' })).rejects.toThrow('chave');
    expect(mockTranscribe).toHaveBeenCalledTimes(1);
  });

  it('propaga o erro da OpenAI', async () => {
    mockTranscribe.mockRejectedValue(new Error('fora do ar'));
    const { transcreverAudio } = carregar();
    await expect(transcreverAudio({ buffer: Buffer.from('a'), mimetype: 'audio/webm' })).rejects.toThrow('fora do ar');
  });
});

describe('resumirConsulta', () => {
  it('manda o prompt com regras e a transcrição, com parâmetros do gpt-5', async () => {
    mockChat.mockResolvedValue(resposta('Queixa principal: dor no joelho.'));
    const { resumirConsulta } = carregar();

    await expect(resumirConsulta('Doutor, dói o joelho.')).resolves.toBe('Queixa principal: dor no joelho.');

    const [args, opcoes] = mockChat.mock.calls[0];
    expect(args.model).toBe('gpt-5.6-luna');
    expect(args.max_completion_tokens).toBe(1500);
    expect(args.reasoning_effort).toBe('none');
    expect(args.messages[0].role).toBe('system');
    expect(args.messages[0].content).toContain('Nunca invente');
    expect(args.messages[0].content).toContain('Queixa principal');
    expect(args.messages[1]).toEqual({ role: 'user', content: 'Transcrição da consulta:\n\nDoutor, dói o joelho.' });
    expect(opcoes).toMatchObject({ maxRetries: 1 });
  });

  it('usa max_tokens em modelos que não são gpt-5', async () => {
    process.env.OPENAI_MODEL_RESUMO = 'gpt-4.1-mini';
    mockChat.mockResolvedValue(resposta('Resumo.'));
    const { resumirConsulta } = carregar();
    await resumirConsulta('x');
    const [args] = mockChat.mock.calls[0];
    expect(args.model).toBe('gpt-4.1-mini');
    expect(args.max_tokens).toBe(900);
    expect(args.max_completion_tokens).toBeUndefined();
  });

  it('herda o modelo de conversa quando não há modelo de resumo', async () => {
    process.env.OPENAI_MODEL_CONVERSA = 'gpt-4.1';
    mockChat.mockResolvedValue(resposta('Resumo.'));
    const { resumirConsulta } = carregar();
    await resumirConsulta('x');
    expect(mockChat.mock.calls[0][0].model).toBe('gpt-4.1');
  });

  it('devolve vazio quando o modelo diz que não há conteúdo clínico', async () => {
    mockChat.mockResolvedValue(resposta('[SEM_CONTEUDO]'));
    const { resumirConsulta } = carregar();
    await expect(resumirConsulta('bom dia, tudo bem?')).resolves.toBe('');
  });

  it('devolve vazio quando a resposta vem sem texto', async () => {
    mockChat.mockResolvedValue({ choices: [] });
    const { resumirConsulta } = carregar();
    await expect(resumirConsulta('x')).resolves.toBe('');
  });

  it('limita o tamanho do resumo', async () => {
    mockChat.mockResolvedValue(resposta('a'.repeat(6000)));
    const { resumirConsulta } = carregar();
    expect((await resumirConsulta('x')).length).toBe(4000);
  });

  it('propaga o erro da OpenAI', async () => {
    mockChat.mockRejectedValue(new Error('timeout'));
    const { resumirConsulta } = carregar();
    await expect(resumirConsulta('x')).rejects.toThrow('timeout');
  });
});
