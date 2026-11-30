/**
 * Data-directory configuration.
 *
 * Resolution order (highest wins):
 *   1. explicit --data-dir flag
 *   2. SHELFCHECK_DATA_DIR environment variable
 *   3. ./data (default)
 */

export interface DataDirResolution {
  dataDir: string;
  source: 'flag' | 'env' | 'default';
}

export function resolveDataDir(flag?: string, env: NodeJS.ProcessEnv = process.env): DataDirResolution {
  if (flag && flag.trim().length > 0) return { dataDir: flag, source: 'flag' };
  const fromEnv = env.SHELFCHECK_DATA_DIR;
  if (fromEnv && fromEnv.trim().length > 0) return { dataDir: fromEnv, source: 'env' };
  return { dataDir: 'data', source: 'default' };
}
