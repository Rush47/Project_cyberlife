import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  applyGithubConfigPatch,
  createInitialGithubSyncState,
  createInitialRaidMirrorState,
  createInitialVmNexusNodes,
  spawnVmNexusNodeInState,
  updateVmNexusNodeModeInState,
} from './githubRaidMirror.ts';
import {
  syncRaid1MirrorToMitek1OnDisk,
  verifyRaid1MirrorIntegrityOnDisk,
} from './githubRaidMirrorServer.ts';
import { createInitialVmState } from './vmEngine.ts';

test('Linux_Shadow_SI_VM host is migrated to spaceship Mitek_1 with identical interface bridge', () => {
  const state = createInitialVmState('2026-12-07T03:00:00.000Z');
  assert.equal(state.endpoint.stationName, 'Mitek_1');
  assert.equal(state.endpoint.vmName, 'Linux_Shadow_SI_VM');
  assert.equal(state.endpoint.ipAddress, '127.0.0.1');
  assert.equal(state.endpoint.remoteWsUrl, 'ws://localhost:3000/ws/live-transmission');
  assert.ok(state.endpoint.engineName.includes('Unreal Engine 5.6 Enterprise Apex'));
  assert.ok(state.endpoint.engineName.includes('Mitek_1'));
});

test('createInitialRaidMirrorState populates 6 VM_Nexus_Core nodes including Linux_Shadow_SI_VM and 1:1 RAID-1 legs on Mitek_1', () => {
  const nodes = createInitialVmNexusNodes('2026-12-07T03:00:00.000Z', 8, 32, 512);
  assert.equal(nodes.length, 6);
  assert.equal(nodes[0]?.id, 'Linux_Shadow_SI_VM');
  assert.ok(nodes.some((n) => n.id === 'VM_Mitek_1_Mirror_RAID1'));
  assert.ok(nodes.some((n) => n.id === 'VM_Mitek_1_Core'));
  assert.ok(nodes.some((n) => n.id === 'VM_Shadow_01'));
  assert.ok(nodes.some((n) => n.id === 'VM_Shadow_02'));
  assert.ok(nodes.some((n) => n.id === 'VM_Lucy_Mesh_01_10000'));

  const raid = createInitialRaidMirrorState('2026-12-07T03:00:00.000Z', 8, 32, 512);
  assert.equal(raid.arrayName, '/dev/md0');
  assert.ok(raid.raidLevel.includes('RAID-1'));
  assert.equal(raid.syncPercent, 100);
  assert.equal(raid.primaryLeg.vmId, 'Linux_Shadow_SI_VM');
  assert.ok(raid.primaryLeg.hostLocation.includes('Mitek_1'));
  assert.equal(raid.mitek1MirrorLeg.vmId, 'VM_Mitek_1_Mirror_RAID1');
});

test('updateVmNexusNodeModeInState and spawnVmNexusNodeInState update VM_Nexus_Core nodes', () => {
  const base = createInitialVmState('2026-12-07T03:00:00.000Z');
  const updatedModeRes = updateVmNexusNodeModeInState(
    base,
    'Linux_Shadow_SI_VM',
    'SSH',
    '2026-12-07T03:01:00.000Z'
  );
  assert.equal(updatedModeRes.ok, true);
  if (!updatedModeRes.ok) return;
  const primaryVmNode = updatedModeRes.state.raidMirror.vmNodes.find(
    (n) => n.id === 'Linux_Shadow_SI_VM'
  );
  assert.equal(primaryVmNode?.mode, 'SSH');

  const spawnedRes = spawnVmNexusNodeInState(
    updatedModeRes.state,
    { mode: 'HYBRYDA SSH+MCP' },
    '2026-12-07T03:02:00.000Z'
  );
  assert.equal(spawnedRes.ok, true);
  assert.equal(spawnedRes.state.raidMirror.vmNodes.length, 7);
  assert.equal(spawnedRes.node.id, 'VM_Mitek_1_Mirror_07');
});

test('createInitialGithubSyncState and applyGithubConfigPatch lock exclusively to bidirectional Project_cyberlife with Rush47', () => {
  const gh = createInitialGithubSyncState('2026-12-07T03:00:00.000Z', false, 'u6930438163');
  assert.equal(gh.owner, 'Rush47');
  assert.equal(gh.repoName, 'Project_cyberlife');
  assert.equal(gh.secretEnvVarName, 'GITHUB_TOKEN');
  assert.equal(gh.syncMode, 'bidirectional');
  assert.equal(gh.autoSyncOnSystemSync, false);
  const withToken = createInitialGithubSyncState(undefined, true);
  assert.equal(withToken.remoteHeadSha, null);
  assert.equal(withToken.lastRemoteConfirmedAt, null);
  assert.equal(withToken.authenticatedUser, null);
  assert.deepEqual(withToken.history, []);

  const base = createInitialVmState('2026-12-07T03:00:00.000Z');
  const rejectedOtherRepo = applyGithubConfigPatch(
    base,
    { repoName: 'other-legacy-repo' },
    true,
    '2026-12-07T03:04:00.000Z'
  );
  assert.equal(rejectedOtherRepo.ok, false);

  const rejectedOneWay = applyGithubConfigPatch(
    base,
    { syncMode: 'push' },
    true,
    '2026-12-07T03:04:30.000Z'
  );
  assert.equal(rejectedOneWay.ok, false);

  const patchedRes = applyGithubConfigPatch(
    base,
    {
      repoName: 'Project_cyberlife',
      owner: 'Rush47',
      branch: 'main',
      syncMode: 'bidirectional',
      autoSyncOnSystemSync: true,
    },
    true,
    '2026-12-07T03:05:00.000Z'
  );
  assert.equal(patchedRes.ok, true);
  if (!patchedRes.ok) return;
  assert.equal(patchedRes.state.githubSync.owner, 'Rush47');
  assert.equal(patchedRes.state.githubSync.repoName, 'Project_cyberlife');
  assert.equal(
    patchedRes.state.githubSync.remoteUrl,
    'https://github.com/Rush47/Project_cyberlife.git'
  );
});

test('syncGithubProjectLinuxClientBidirectional pulls, pushes with force:false, and confirms remote SHA', async () => {
  const { syncGithubProjectLinuxClientBidirectional } = await import('./githubRaidMirrorServer.ts');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-project-linux-client-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'src'), { recursive: true });
    fs.writeFileSync(path.join(tmpRoot, 'package.json'), JSON.stringify({ name: 'test-client' }), 'utf8');
    fs.writeFileSync(path.join(tmpRoot, '.env.example'), 'PORT=3000\nGITHUB_OWNER=Rush47\nGITHUB_REPO=Project_cyberlife\nGITHUB_BRANCH=main\n', 'utf8');
    fs.writeFileSync(path.join(tmpRoot, '.env'), 'GITHUB_TOKEN=super_secret_should_never_sync\n', 'utf8');
    fs.writeFileSync(path.join(tmpRoot, 'src', 'local.ts'), 'export const localVal = 1;\n', 'utf8');

    const requestedUrls: string[] = [];
    const uploadedTreePaths: string[] = [];
    const sentPatches: Array<{ sha?: string; force?: boolean }> = [];
    let currentRemoteSha = 'remotehash001';
    const mockRemoteFile = 'export const fromRemote = true;\n';
    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      requestedUrls.push(`${init?.method ?? 'GET'} ${url}`);
      if (url === 'https://api.github.com/user') {
        return new Response(JSON.stringify({ login: 'Rush47' }), { status: 200 });
      }
      if (url === 'https://api.github.com/repos/Rush47/Project_cyberlife') {
        return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
      }
      if (url === 'https://api.github.com/repos/Rush47/Project_cyberlife/git/ref/heads/main') {
        return new Response(JSON.stringify({ object: { sha: currentRemoteSha } }), { status: 200 });
      }
      if (url.includes('/git/trees/remotehash001?recursive=1')) {
        return new Response(
          JSON.stringify({
            tree: [
              { path: 'src/remote_only.ts', type: 'blob', sha: 'remoteblobsha1', size: mockRemoteFile.length },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/git/blobs/remoteblobsha1')) {
        return new Response(
          JSON.stringify({
            content: Buffer.from(mockRemoteFile, 'utf8').toString('base64'),
            encoding: 'base64',
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/git/trees') && init?.method === 'POST') {
        const treeBody = JSON.parse(String(init.body ?? '{}')) as { tree?: Array<{ path?: string }> };
        for (const item of treeBody.tree ?? []) {
          if (item.path) uploadedTreePaths.push(item.path);
        }
        return new Response(JSON.stringify({ sha: 'newtreesha002' }), { status: 201 });
      }
      if (url.endsWith('/git/commits') && init?.method === 'POST') {
        return new Response(JSON.stringify({ sha: 'newcommitsha003' }), { status: 201 });
      }
      if (url.endsWith('/git/refs/heads/main') && init?.method === 'PATCH') {
        sentPatches.push(JSON.parse(String(init.body ?? '{}')) as { sha?: string; force?: boolean });
        currentRemoteSha = 'newcommitsha003';
        return new Response(JSON.stringify({ object: { sha: 'newcommitsha003' } }), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    };

    const base = createInitialVmState('2026-12-14T18:50:00.000Z');
    const res = await syncGithubProjectLinuxClientBidirectional(base, {
      workspaceRoot: tmpRoot,
      direction: 'push',
      tokenOverride: 'ghp_test_mock_token',
      fetchImpl: mockFetch,
      nowIso: '2026-12-14T18:51:00.000Z',
    });

    assert.equal(res.ok, true);
    assert.equal(res.pulledFiles, 1);
    assert.ok(res.pushedFiles >= 2);
    assert.equal(res.confirmedRemoteSha, 'newcommitsha003');
    assert.equal(sentPatches.length, 1);
    assert.equal(sentPatches[0]?.force, false);
    assert.ok(uploadedTreePaths.includes('.env.example'));
    assert.ok(!uploadedTreePaths.includes('.env'));
    assert.equal(res.state.githubSync.owner, 'Rush47');
    assert.equal(res.state.githubSync.repoName, 'Project_cyberlife');
    assert.equal(res.state.githubSync.syncMode, 'bidirectional');
    assert.equal(res.state.githubSync.syncPhase, 'SYNCED_REMOTE');
    assert.equal(res.state.githubSync.lastSyncStatus, 'SYNCED_BIDIRECTIONAL');
    assert.ok(fs.existsSync(path.join(tmpRoot, 'src', 'remote_only.ts')));
    assert.ok(requestedUrls.every((u) => u.includes('/Rush47/') || u.endsWith('/user')));
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('checkAutomaticGithubSyncNeeded ignores timestamp-only changes and conflict retry preserves both files', async () => {
  const {
    checkAutomaticGithubSyncNeeded,
    computeGitBlobSha1,
    syncGithubProjectLinuxClientBidirectional,
  } = await import('./githubRaidMirrorServer.ts');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-conflict-canonical-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'src'), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'data'), { recursive: true });
    const pkg = JSON.stringify({ name: 'test-client' });
    const manifestV1 = JSON.stringify({ moduleId: 'mitek_1', lastUpdatedAt: '2026-12-14T10:00:00Z', value: 42 });
    const sharedV1 = 'export const x = 1;\n';
    fs.writeFileSync(path.join(tmpRoot, 'package.json'), pkg, 'utf8');
    fs.writeFileSync(path.join(tmpRoot, 'data', 'mitek_1_manifest.json'), manifestV1, 'utf8');
    fs.writeFileSync(path.join(tmpRoot, 'src', 'shared.ts'), sharedV1, 'utf8');

    let remoteHead = 'head-v1';
    let patchAttempts = 0;
    const remoteSharedV2 = 'export const x = 2; // remote change\n';
    const remoteSharedV2Sha = computeGitBlobSha1(remoteSharedV2);
    const sharedV1Sha = computeGitBlobSha1(sharedV1);
    const pkgSha = computeGitBlobSha1(pkg);

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url === 'https://api.github.com/user') {
        return new Response(JSON.stringify({ login: 'Rush47' }), { status: 200 });
      }
      if (url === 'https://api.github.com/repos/Rush47/Project_cyberlife') {
        return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
      }
      if (url === 'https://api.github.com/repos/Rush47/Project_cyberlife/git/ref/heads/main') {
        return new Response(JSON.stringify({ object: { sha: remoteHead } }), { status: 200 });
      }
      if (url.includes(`/git/trees/head-v1?recursive=1`)) {
        return new Response(
          JSON.stringify({
            tree: [
              { path: 'package.json', type: 'blob', sha: pkgSha, size: pkg.length },
              { path: 'src/shared.ts', type: 'blob', sha: sharedV1Sha, size: sharedV1.length },
              { path: 'data/mitek_1_manifest.json', type: 'blob', sha: computeGitBlobSha1(manifestV1), size: manifestV1.length },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes(`/git/trees/head-v2-concurrent?recursive=1`)) {
        return new Response(
          JSON.stringify({
            tree: [
              { path: 'package.json', type: 'blob', sha: pkgSha, size: pkg.length },
              { path: 'src/shared.ts', type: 'blob', sha: remoteSharedV2Sha, size: remoteSharedV2.length },
              { path: 'data/mitek_1_manifest.json', type: 'blob', sha: computeGitBlobSha1(manifestV1), size: manifestV1.length },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.endsWith(`/git/blobs/${remoteSharedV2Sha}`)) {
        return new Response(
          JSON.stringify({
            content: Buffer.from(remoteSharedV2, 'utf8').toString('base64'),
            encoding: 'base64',
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/git/trees') && init?.method === 'POST') {
        return new Response(JSON.stringify({ sha: 'tree-next' }), { status: 201 });
      }
      if (url.endsWith('/git/commits') && init?.method === 'POST') {
        return new Response(JSON.stringify({ sha: 'commit-merged-v3' }), { status: 201 });
      }
      if (url.endsWith('/git/refs/heads/main') && init?.method === 'PATCH') {
        patchAttempts += 1;
        if (patchAttempts === 1) {
          remoteHead = 'head-v2-concurrent';
          return new Response(JSON.stringify({ message: 'Update is not a fast forward' }), { status: 422 });
        }
        remoteHead = 'commit-merged-v3';
        return new Response(JSON.stringify({ object: { sha: 'commit-merged-v3' } }), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    };

    const prevToken = process.env.GITHUB_TOKEN;
    process.env.GITHUB_TOKEN = 'ghp_test_mock_token';
    try {
      const base = createInitialVmState('2026-12-14T18:50:00.000Z');
      // 1. Initial sync establishes canonical baseline
      const first = await syncGithubProjectLinuxClientBidirectional({ ...base, githubSync: { ...base.githubSync, autoSyncOnSystemSync: true } }, {
        workspaceRoot: tmpRoot,
        tokenOverride: 'ghp_test_mock_token',
        fetchImpl: mockFetch,
        nowIso: '2026-12-14T18:51:00.000Z',
      });
      assert.equal(first.ok, true);
      assert.equal(patchAttempts, 0);

      // 2. Volatile timestamp update alone must NOT trigger automatic sync
      const manifestV2TimestampOnly = JSON.stringify({
        moduleId: 'mitek_1',
        lastUpdatedAt: '2026-12-14T18:52:00Z',
        value: 42,
      });
      fs.writeFileSync(path.join(tmpRoot, 'data', 'mitek_1_manifest.json'), manifestV2TimestampOnly, 'utf8');

      const checkNoChange = await checkAutomaticGithubSyncNeeded(first.state, {
        workspaceRoot: tmpRoot,
        fetchImpl: mockFetch,
      });
      assert.equal(checkNoChange.needed, false);

      // 3. Edit local shared.ts -> triggers sync, hits 422 concurrent remote update, keeps both versions
      fs.writeFileSync(path.join(tmpRoot, 'src', 'shared.ts'), 'export const x = 99; // local edit\n', 'utf8');
      const checkChanged = await checkAutomaticGithubSyncNeeded(first.state, {
        workspaceRoot: tmpRoot,
        fetchImpl: mockFetch,
      });
      assert.equal(checkChanged.needed, true);

      const merged = await syncGithubProjectLinuxClientBidirectional(first.state, {
        workspaceRoot: tmpRoot,
        tokenOverride: 'ghp_test_mock_token',
        fetchImpl: mockFetch,
        nowIso: '2026-12-14T18:53:00.000Z',
      });
      assert.equal(merged.ok, true);
      assert.equal(patchAttempts, 2);
      assert.ok(merged.conflictFiles >= 1);
      assert.equal(merged.confirmedRemoteSha, 'commit-merged-v3');
      assert.ok(fs.existsSync(path.join(tmpRoot, 'src', 'shared.remote-conflict-head-v2.ts')));
      assert.equal(
        fs.readFileSync(path.join(tmpRoot, 'src', 'shared.ts'), 'utf8'),
        'export const x = 99; // local edit\n'
      );
    } finally {
      if (prevToken === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = prevToken;
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('syncRaid1MirrorToMitek1OnDisk and verifyRaid1MirrorIntegrityOnDisk write and verify 1:1 mirror artifacts and inject Linux_Shadow_SI_VM when missing', () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'raid1-mitek1-test-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'data'), { recursive: true });
    fs.writeFileSync(
      path.join(tmpRoot, 'package.json'),
      JSON.stringify({ name: 'mitek-1-test' }),
      'utf8'
    );
    const base = createInitialVmState('2026-12-07T03:00:00.000Z');
    const legacyState = {
      ...base,
      raidMirror: {
        ...base.raidMirror,
        vmNodes: base.raidMirror.vmNodes.filter((n) => n.id !== 'Linux_Shadow_SI_VM'),
      },
    };
    const synced = syncRaid1MirrorToMitek1OnDisk(
      legacyState,
      tmpRoot,
      'Odświeżenie maszyn wirtualnych i dodanie Linux_Shadow_SI_VM',
      '2026-12-07T03:10:00.000Z'
    );
    assert.equal(synced.state.raidMirror.status, 'ACTIVE_SYNCED');
    assert.equal(synced.state.raidMirror.syncPercent, 100);
    assert.equal(synced.state.raidMirror.vmNodes[0]?.id, 'Linux_Shadow_SI_VM');
    assert.equal(synced.state.raidMirror.primaryLeg.vmId, 'Linux_Shadow_SI_VM');
    assert.ok(
      fs.existsSync(
        path.join(tmpRoot, 'linux_shadow_si_vm/mitek_1_raid1_mirror/mdstat_raid1.conf')
      )
    );

    const verified = verifyRaid1MirrorIntegrityOnDisk(
      synced.state,
      tmpRoot,
      '2026-12-07T03:11:00.000Z'
    );
    assert.equal(verified.ok, true);
    assert.equal(verified.state.raidMirror.status, 'VERIFIED_1TO1');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('syncGithubProjectLinuxClientBidirectional skips false .remote-conflict backups for timestamp-only runtime manifests', async () => {
  const {
    computeGitBlobSha1,
    syncGithubProjectLinuxClientBidirectional,
  } = await import('./githubRaidMirrorServer.ts');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-canonical-pull-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'linux_shadow_si_vm'), { recursive: true });
    const baseManifest = JSON.stringify(
      {
        vmName: 'Linux_Shadow_SI_VM',
        updatedAt: '2026-12-14T18:55:00.000Z',
        status: 'ACTIVE',
      },
      null,
      2
    );
    const localManifest = JSON.stringify(
      {
        vmName: 'Linux_Shadow_SI_VM',
        updatedAt: '2026-12-14T19:00:00.000Z',
        status: 'ACTIVE',
      },
      null,
      2
    );
    const remoteManifest = JSON.stringify(
      {
        vmName: 'Linux_Shadow_SI_VM',
        updatedAt: '2026-12-14T19:45:00.000Z',
        status: 'ACTIVE',
      },
      null,
      2
    );
    fs.writeFileSync(path.join(tmpRoot, 'linux_shadow_si_vm', 'vm-manifest.json'), baseManifest, 'utf8');
    let activeRemoteContent = baseManifest;
    let remoteHead = 'head-canon-0';
    let pushedTree = false;
    let trackPushes = false;

    const mockFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      if (url === 'https://api.github.com/user') {
        return new Response(JSON.stringify({ login: 'Rush47' }), { status: 200 });
      }
      if (url === 'https://api.github.com/repos/Rush47/Project_cyberlife') {
        return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
      }
      if (url === 'https://api.github.com/repos/Rush47/Project_cyberlife/git/ref/heads/main') {
        return new Response(JSON.stringify({ object: { sha: remoteHead } }), { status: 200 });
      }
      if (url.includes(`/git/trees/${remoteHead}?recursive=1`)) {
        const activeSha = computeGitBlobSha1(activeRemoteContent);
        return new Response(
          JSON.stringify({
            tree: [
              {
                path: 'linux_shadow_si_vm/vm-manifest.json',
                type: 'blob',
                sha: activeSha,
                size: activeRemoteContent.length,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/git/blobs/')) {
        return new Response(
          JSON.stringify({
            content: Buffer.from(activeRemoteContent, 'utf8').toString('base64'),
            encoding: 'base64',
          }),
          { status: 200 }
        );
      }
      if (url.endsWith('/git/trees') && init?.method === 'POST') {
        if (trackPushes) pushedTree = true;
        return new Response(JSON.stringify({ sha: 'tree-canon-2' }), { status: 201 });
      }
      if (url.endsWith('/git/commits') && init?.method === 'POST') {
        return new Response(JSON.stringify({ sha: 'commit-canon-2' }), { status: 201 });
      }
      if (url.endsWith('/git/refs/heads/main') && init?.method === 'PATCH') {
        remoteHead = 'commit-canon-2';
        return new Response(JSON.stringify({ object: { sha: 'commit-canon-2' } }), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    };

    const base = createInitialVmState('2026-12-14T19:00:00.000Z');
    const first = await syncGithubProjectLinuxClientBidirectional({ ...base, githubSync: { ...base.githubSync, autoSyncOnSystemSync: true } }, {
      workspaceRoot: tmpRoot,
      tokenOverride: 'ghp_test_mock_token',
      fetchImpl: mockFetch,
      nowIso: '2026-12-14T18:56:00.000Z',
    });
    assert.equal(first.ok, true);

    // Mutate only volatile updatedAt locally and remotely
    fs.writeFileSync(path.join(tmpRoot, 'linux_shadow_si_vm', 'vm-manifest.json'), localManifest, 'utf8');
    activeRemoteContent = remoteManifest;
    remoteHead = 'head-canon-remote-tick';
    trackPushes = true;

    const res = await syncGithubProjectLinuxClientBidirectional(first.state, {
      workspaceRoot: tmpRoot,
      tokenOverride: 'ghp_test_mock_token',
      fetchImpl: mockFetch,
      nowIso: '2026-12-14T19:50:00.000Z',
    });
    assert.equal(res.ok, true);
    assert.equal(res.conflictFiles, 0);
    const filesInVmDir = fs.readdirSync(path.join(tmpRoot, 'linux_shadow_si_vm'));
    assert.equal(
      filesInVmDir.some((f) => f.includes('.remote-conflict-')),
      false
    );
    assert.equal(pushedTree, false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('syncGithubProjectLinuxClientBidirectional skips identical non-tracked files (docs, binary assets) and ignores snake_case synced_at', async () => {
  const {
    checkAutomaticGithubSyncNeeded,
    computeGitBlobSha1Buffer,
    syncGithubProjectLinuxClientBidirectional,
  } = await import('./githubRaidMirrorServer.ts');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'gh-nontracked-skip-'));
  try {
    fs.mkdirSync(path.join(tmpRoot, 'docs'), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'public', 'assets', 'aistudio'), { recursive: true });
    fs.mkdirSync(path.join(tmpRoot, 'data'), { recursive: true });

    const docContent = '# Shadow UI\nDokumentacja.\n';
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01, 0xff]);
    const earthV1 = JSON.stringify({ module: 'earth', synced_at: '2026-12-14T20:00:00.000Z', score: 98 });

    fs.writeFileSync(path.join(tmpRoot, 'package.json'), JSON.stringify({ name: 'test-client' }), 'utf8');
    fs.writeFileSync(path.join(tmpRoot, 'docs', 'shadow-generative-ui.md'), docContent, 'utf8');
    fs.writeFileSync(path.join(tmpRoot, 'public', 'assets', 'aistudio', 'sample.png'), pngBytes);
    fs.writeFileSync(path.join(tmpRoot, 'data', 'earth_module_manifest.json'), earthV1, 'utf8');

    const pkgBytes = fs.readFileSync(path.join(tmpRoot, 'package.json'));
    const earthBytes = fs.readFileSync(path.join(tmpRoot, 'data', 'earth_module_manifest.json'));
    const docSha = computeGitBlobSha1Buffer(Buffer.from(docContent, 'utf8'));
    const pngSha = computeGitBlobSha1Buffer(pngBytes);
    const pkgSha = computeGitBlobSha1Buffer(pkgBytes);
    const earthSha = computeGitBlobSha1Buffer(earthBytes);

    let blobDownloads = 0;
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url === 'https://api.github.com/user') {
        return new Response(JSON.stringify({ login: 'Rush47' }), { status: 200 });
      }
      if (url === 'https://api.github.com/repos/Rush47/Project_cyberlife') {
        return new Response(JSON.stringify({ default_branch: 'main' }), { status: 200 });
      }
      if (url === 'https://api.github.com/repos/Rush47/Project_cyberlife/git/ref/heads/main') {
        return new Response(JSON.stringify({ object: { sha: 'head-nontracked-1' } }), { status: 200 });
      }
      if (url.includes('/git/trees/head-nontracked-1?recursive=1')) {
        return new Response(
          JSON.stringify({
            tree: [
              { path: 'package.json', type: 'blob', sha: pkgSha, size: pkgBytes.length },
              { path: 'data/earth_module_manifest.json', type: 'blob', sha: earthSha, size: earthBytes.length },
              { path: 'docs/shadow-generative-ui.md', type: 'blob', sha: docSha, size: docContent.length },
              { path: 'public/assets/aistudio/sample.png', type: 'blob', sha: pngSha, size: pngBytes.length },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/git/blobs/')) {
        blobDownloads += 1;
        return new Response(JSON.stringify({ content: '', encoding: 'base64' }), { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    };

    const prevToken = process.env.GITHUB_TOKEN;
    process.env.GITHUB_TOKEN = 'ghp_test_mock_token';
    try {
      const base = createInitialVmState('2026-12-14T20:00:00.000Z');
      const res = await syncGithubProjectLinuxClientBidirectional({ ...base, githubSync: { ...base.githubSync, autoSyncOnSystemSync: true } }, {
        workspaceRoot: tmpRoot,
        tokenOverride: 'ghp_test_mock_token',
        fetchImpl: mockFetch,
        nowIso: '2026-12-14T20:01:00.000Z',
      });
      assert.equal(res.ok, true);
      assert.equal(res.pulledFiles, 0);
      assert.equal(res.pushedFiles, 0);
      assert.equal(blobDownloads, 0);

      // Update snake_case synced_at only -> must NOT trigger auto sync
      const earthV2 = JSON.stringify({ module: 'earth', synced_at: '2026-12-14T20:05:00.000Z', score: 98 });
      fs.writeFileSync(path.join(tmpRoot, 'data', 'earth_module_manifest.json'), earthV2, 'utf8');
      const neededCheck = await checkAutomaticGithubSyncNeeded(res.state, {
        workspaceRoot: tmpRoot,
        fetchImpl: mockFetch,
      });
      assert.equal(neededCheck.needed, false);
    } finally {
      if (prevToken === undefined) delete process.env.GITHUB_TOKEN;
      else process.env.GITHUB_TOKEN = prevToken;
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});


test('does not seed a branch or claim verification when configured GitHub HEAD cannot be read', async () => {
  const { syncGithubProjectLinuxClientBidirectional } = await import('./githubRaidMirrorServer.ts');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'cyberlife-head-check-'));
  const base = createInitialVmState();
  try {
    const requests: string[] = [];
    const result = await syncGithubProjectLinuxClientBidirectional({
      ...base,
      githubSync: { ...base.githubSync, owner: 'legacy-owner', branch: 'old-branch' },
    }, {
      workspaceRoot: tmpRoot,
      tokenOverride: 'test-token',
      fetchImpl: async (url, init) => {
        requests.push(`${init?.method ?? 'GET'} ${url}`);
        if (String(url).endsWith('/user')) return Response.json({ login: 'test-operator' });
        if (String(url).endsWith('/Project_cyberlife')) return Response.json({ default_branch: 'different' });
        return new Response(null, { status: 404 });
      },
    });
    assert.equal(result.ok, false);
    assert.equal(result.confirmedRemoteSha, null);
    assert.equal(result.state.githubSync.syncPhase, 'FAILED');
    assert.deepEqual(requests, [
      'GET https://api.github.com/user',
      'GET https://api.github.com/repos/Rush47/Project_cyberlife',
      'GET https://api.github.com/repos/Rush47/Project_cyberlife/git/ref/heads/main',
    ]);
  } finally { fs.rmSync(tmpRoot, { recursive: true, force: true }); }
});
