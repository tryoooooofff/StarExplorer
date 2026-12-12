export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startSimulation } = await import('./server/bridge');
    startSimulation();
  }
}
