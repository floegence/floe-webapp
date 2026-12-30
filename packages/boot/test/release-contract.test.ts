import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

function repoRoot(): string {
  let dir = __dirname;
  while (dir !== dirname(dir)) {
    if (existsSync(join(dir, 'package.json')) && existsSync(join(dir, 'pnpm-lock.yaml'))) {
      return dir;
    }
    dir = dirname(dir);
  }
  throw new Error('Could not find repository root');
}

function readText(path: string): string {
  return readFileSync(join(repoRoot(), path), 'utf-8');
}

function readJson<T>(path: string): T {
  return JSON.parse(readText(path)) as T;
}

type PackageJson = {
  version?: string;
  license?: string;
  engines?: Record<string, string>;
  packageManager?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
};

describe('release dependency and runtime contract', () => {
  const flowersecVersion = '8.3.6';
  const flowersecGoModule = `github.com/floegence/flowersec/flowersec-go/v${flowersecVersion.split('.')[0]}`;
  const nodeVersion = '24.20.0';
  const goVersion = '1.27.1';

  it(`keeps Node and Go requirements aligned with Flowersec SDK ${flowersecVersion}`, () => {
    const rootPkg = readJson<PackageJson>('package.json');
    const initPkg = readJson<PackageJson>('packages/init/package.json');
    const corePkg = readJson<PackageJson>('packages/core/package.json');
    const bootPkg = readJson<PackageJson>('packages/boot/package.json');
    const protocolPkg = readJson<PackageJson>('packages/protocol/package.json');
    const ci = readText('.github/workflows/ci.yml');
    const release = readText('.github/workflows/release.yml');
    const configuredNodeVersion = readText('.node-version').trim();
    const initBuild = readText('packages/init/build.config.ts');

    expect(rootPkg.engines?.node).toBe(`>=${nodeVersion}`);
    expect(corePkg.engines?.node).toBe(`>=${nodeVersion}`);
    expect(bootPkg.engines?.node).toBe(`>=${nodeVersion}`);
    expect(protocolPkg.engines?.node).toBe(`>=${nodeVersion}`);
    expect(initPkg.engines?.node).toBe(`>=${nodeVersion}`);
    expect(ci).toContain('node-version-file: .node-version');
    expect(release).toContain('node-version-file: .node-version');
    expect(ci).toContain('run: pnpm lint');
    expect(ci).not.toMatch(/make check|playwright install|setup-go/u);
    expect(release).toContain('uses: actions/setup-go@v6');
    expect(release).toContain(`go-version: ${goVersion}`);
    expect(configuredNodeVersion).toBe(nodeVersion);
    expect(initBuild).toContain("target: 'node24'");
  });

  it('uses the workspace toolchain in development, CI and release builds', () => {
    const root = readJson<PackageJson>('package.json');
    expect(root.packageManager).toMatch(/^pnpm@\d+\.\d+\.\d+$/u);
    expect(root.packageManager).toBe(`pnpm@${root.engines?.pnpm}`);
    expect(readText('.corepack-version').trim()).toMatch(/^\d+\.\d+\.\d+$/u);
    expect(readText('Makefile')).not.toMatch(/^\tpnpm /mu);
    for (const name of ['ci', 'release']) {
      const workflow = readText(`.github/workflows/${name}.yml`);
      expect(workflow).toContain('./scripts/bin/pnpm --version');
      expect(workflow).toContain('echo "$GITHUB_WORKSPACE/scripts/bin" >> "$GITHUB_PATH"');
      expect(workflow).toContain('pnpm install --frozen-lockfile');
    }
  });

  it('keeps all published package versions aligned', () => {
    const corePkg = readJson<PackageJson>('packages/core/package.json');
    const bootPkg = readJson<PackageJson>('packages/boot/package.json');
    const protocolPkg = readJson<PackageJson>('packages/protocol/package.json');
    const initPkg = readJson<PackageJson>('packages/init/package.json');

    expect(corePkg.version).toBe('0.110.17');
    for (const template of ['minimal', 'full']) {
      const config = readJson<{overrides: Record<string, string>; pnpm: {overrides: Record<string, string>}}>(`packages/init/templates/${template}/_package.json`);
      expect(config.overrides.dompurify).toBe('^3.5.1');
      expect(config.overrides.katex).toBe('0.18.10');
      expect(config.overrides.parse5).toBe('8.1.1');
      expect(config.overrides.rollup).toBe('4.68.1');
      expect(config.pnpm.overrides).toEqual(config.overrides);
    }
    expect(bootPkg.version).toBe(corePkg.version);
    expect(protocolPkg.version).toBe(corePkg.version);
    expect(initPkg.version).toBe(corePkg.version);
  });

  it('keeps removed Boot compatibility APIs out of release surfaces', () => {
    const bootIndex = readText('packages/boot/src/index.ts');
    const acquisition = readText('packages/boot/src/acquisition.ts');
    const forbiddenBootApi = [
      'BrowserControllerOptions',
      'ScopeResolver',
      'createBootstrapScopeResolvers',
      'FLOWERSEC_BOOTSTRAP_SCOPE_RESOLVERS',
      'PROXY_RUNTIME_SCOPE_NAME',
      'validateProxyRuntimeScopeEntry',
    ];

    expect(existsSync(join(repoRoot(), 'packages/boot/src/scope.ts'))).toBe(false);
    expect(existsSync(join(repoRoot(), 'packages/boot/test/scope.test.ts'))).toBe(false);
    for (const symbol of forbiddenBootApi) expect(bootIndex).not.toContain(symbol);
    expect(acquisition).not.toContain('BrowserControllerOptions');
  });

  it('references only the pinned Flowersec SDK major in the Go smoke peer', () => {
    const peerDir = join(repoRoot(), 'scripts/flowersec-smoke-peer');
    const files = ['go.mod', 'go.sum', ...readdirSync(peerDir).filter((name) => name.endsWith('.go'))];
    for (const file of files) {
      const text = readFileSync(join(peerDir, file), 'utf-8');
      const modulePaths = text.match(/github\.com\/floegence\/flowersec\/flowersec-go(?:\/v\d+)?\b/gu) ?? [];
      for (const modulePath of modulePaths) expect(modulePath, file).toBe(flowersecGoModule);
    }
  });

  it('ships the repository MIT license in every published package', () => {
    const rootLicense = readText('LICENSE');
    for (const packageDir of ['core', 'boot', 'protocol', 'init']) {
      const packagePath = `packages/${packageDir}`;
      const manifest = readJson<PackageJson>(`${packagePath}/package.json`);
      expect(manifest.license).toBe('MIT');
      expect(readText(`${packagePath}/LICENSE`)).toBe(rootLicense);

      const packResult = JSON.parse(
        execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
          cwd: join(repoRoot(), packagePath),
          encoding: 'utf-8',
        })
      ) as Array<{ files?: Array<{ path?: string }> }>;
      expect(packResult).toHaveLength(1);
      expect(packResult[0]?.files?.some((file) => file.path === 'LICENSE')).toBe(true);
    }
  }, 30_000);

  it('builds the demo and all of its workspace dependencies for Pages', () => {
    const rootPkg = readJson<PackageJson>('package.json');

    expect(rootPkg.scripts?.['build:demo']).toBe(
      "NODE_OPTIONS=--max-old-space-size=4096 pnpm --filter '@floegence/floe-webapp-demo...' build"
    );
  });

  it('uses the published flowersec-core release without local dependency shortcuts', () => {
    const bootPkg = readJson<PackageJson>('packages/boot/package.json');
    const protocolPkg = readJson<PackageJson>('packages/protocol/package.json');
    const lockfile = readText('pnpm-lock.yaml');
    const release = readText('.github/workflows/release.yml');

    expect(bootPkg.dependencies?.['@floegence/flowersec-core']).toBe(flowersecVersion);
    expect(protocolPkg.dependencies?.['@floegence/flowersec-core']).toBe(flowersecVersion);
    expect(lockfile).toContain(`'@floegence/flowersec-core@${flowersecVersion}':`);
    expect(bootPkg.engines?.node).toBe(`>=${nodeVersion}`);

    const manifests = [bootPkg, protocolPkg];
    for (const pkg of manifests) {
      const spec = pkg.dependencies?.['@floegence/flowersec-core'] ?? '';
      expect(spec).not.toMatch(/^(?:file|link|workspace):/u);
      expect(spec).not.toContain('../');
    }
    expect(lockfile).not.toContain("'@floegence/flowersec-core':\n        specifier: workspace:");
    expect(lockfile).not.toContain("'@floegence/flowersec-core':\n        specifier: file:");
    expect(lockfile).not.toContain("'@floegence/flowersec-core':\n        specifier: link:");
    expect(lockfile).not.toContain(
      `'@floegence/flowersec-core':\n        specifier: ${flowersecVersion}\n        version: link:`
    );
    const lockedFlowersecVersions = [
      ...lockfile.matchAll(
        /'@floegence\/flowersec-(?:core|node-native(?:-[a-z0-9-]+)?)@([^']+)':/gu
      ),
    ].map((match) => match[1]);
    expect(new Set(lockedFlowersecVersions)).toEqual(new Set([flowersecVersion]));
    expect(release).toContain('scripts/verify-npm-release-package.mjs');
    expect(release).toContain('scripts/verify-npm-release-consumer.mjs');
    expect(release).toContain('Require a release tag ref');
    const consumerSmoke = readText('scripts/verify-npm-release-consumer.mjs');
    expect(consumerSmoke).toContain("'solid-js@1.9.17'");
    expect(consumerSmoke).toContain("import.meta.resolve('${packageNames[0]}')");
    expect(consumerSmoke).toContain(
      "copyFileSync(new URL('./verify-npm-release-runtime-consumer.mjs', import.meta.url)"
    );
    expect(consumerSmoke).toContain('FLOE_FLOWERSEC_SMOKE_PEER_DIR');
    expect(consumerSmoke).toContain("new URL('./flowersec-smoke-peer/', import.meta.url)");
    const runtimeConsumerSmoke = readText('scripts/verify-npm-release-runtime-consumer.mjs');
    expect(runtimeConsumerSmoke).toContain("from '@floegence/floe-webapp-boot'");
    expect(runtimeConsumerSmoke).toContain("from '@floegence/floe-webapp-protocol'");
    expect(runtimeConsumerSmoke).toContain("spawn('go', ['run', '.']");
    expect(runtimeConsumerSmoke).toContain("GOWORK: 'off'");
    expect(runtimeConsumerSmoke).not.toContain("from '@floegence/flowersec-core/node'");

    const goModule = readText('scripts/flowersec-smoke-peer/go.mod');
    const goChecksums = readText('scripts/flowersec-smoke-peer/go.sum');
    const goPeer = readText('scripts/flowersec-smoke-peer/main.go');
    expect(goModule).toContain(`go ${goVersion}`);
    expect(goModule.split('\n')).toContain(`require ${flowersecGoModule} v${flowersecVersion}`);
    expect(goModule).not.toMatch(/^replace\s/mu);
    expect(goModule).not.toContain('../');
    expect(existsSync(join(repoRoot(), 'scripts/flowersec-smoke-peer/go.work'))).toBe(false);
    expect(goChecksums).toContain(`${flowersecGoModule} v${flowersecVersion} h1:`);
    expect(goPeer).toContain('flowersec.NewAcceptor');
    expect(goPeer).toContain('flowersec.NewWebSocketHTTPServer');
    expect(goPeer).toContain('controlplane.NewIssuer().IssueDirect');
    expect(goPeer).toContain('controlplane.EndpointConfig');
    expect(goPeer).toContain('controlplane.CAPolicy()');
  });

  it('validates the frozen dependency graph before running the local quality gate', () => {
    const makefile = readText('Makefile');
    const release = readText('.github/workflows/release.yml');
    const rootPkg = readJson<PackageJson>('package.json');

    expect(makefile).toMatch(
      /^check: install flowersec-smoke-peer lint typecheck test build verify packed-consumer window-status workbench-header persistent-scrollbar chat-media activity-navigation bottom-bar-companion settings input-history pdf asset-recovery resource-cache reload-placeholder remote-input remote-pointer mobile-viewport overlay-viewport file-loading compact-surfaces dialog directory-favorites adaptive-layout async-layout svg-editor-security graph-blob-workers graph-production tabs-accessibility inline-code long-thread-primitives split-workspace business-controls consumer-budgets button-contrast checkbox-states prompt-card context-menu-actions preview-search$/mu
    );
    expect(makefile).toMatch(/^install:\n\t\.\/scripts\/bin\/pnpm install --frozen-lockfile$/mu);
    expect(makefile).toMatch(
      /^bottom-bar-companion:\n\tnode scripts\/check-bottom-bar-companion-browser\.mjs$/mu
    );
    expect(makefile).toMatch(/^settings:\n\t\.\/scripts\/bin\/pnpm test:settings$/mu);
    expect(rootPkg.scripts?.['test:settings']).toContain('node scripts/check-settings-heading-browser.mjs');
    expect(makefile).toMatch(/^pre-push: check\n\t\.\/scripts\/bin\/pnpm audit:dependencies$/mu);
    expect(readText('.githooks/pre-push')).toContain('scripts/check-main-snapshot.sh "$local_oid"');
    expect(readText('scripts/check-main-snapshot.sh')).toContain('make pre-push');
    expect(release).not.toMatch(/playwright install|run: pnpm test/u);
    expect(release).toContain('- name: Build packages');
    expect(makefile).toMatch(
      /^flowersec-smoke-peer:\n\tcd scripts\/flowersec-smoke-peer && GOWORK=off go test \.\/\.\.\. && GOWORK=off go vet \.\/\.\.\.$/mu
    );
    expect(makefile).toMatch(
      /^packed-consumer:\n\tnode scripts\/verify-npm-release-consumer\.mjs --packed$/mu
    );
  });
});
