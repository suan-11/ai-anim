export const renderSettings: Readonly<{ imageFormat: 'jpeg'; concurrency: number; timeoutInMilliseconds: number }>;
export function createWebpackOverride(opts?: { pkgDir?: string; rootDir?: string }): (config: any) => any;
