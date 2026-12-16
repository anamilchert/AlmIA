describe('rotas', () => {
  it.each([
    'agendamentoRoutes',
    'anotacaoRoutes',
    'atestadoRoutes',
    'bloqueioRoutes',
    'cidRoutes',
    'authRoutes',
    'clinicConfig.routes',
    'consultaIARoutes',
    'conversaRoutes',
    'dashboardRoutes',
    'pacienteRoutes',
    'receitaRoutes',
    'whatsappRoutes',
  ])('%s carrega e define rotas', (arquivo) => {
    const router = require(`../../src/routes/${arquivo}`);
    expect(typeof router).toBe('function');
    expect(router.stack.length).toBeGreaterThan(0);
  });
});