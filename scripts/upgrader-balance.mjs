import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom' });
try {
  const { reportUpgraderBalance } = await vite.ssrLoadModule('/scripts/upgrader-balance.ts');
  console.log(reportUpgraderBalance());
} finally {
  await vite.close();
}
