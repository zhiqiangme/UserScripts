const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { tmpdir } = require('node:os');
const { metadata, plan } = require('../.github/scripts/release.cjs');

const source = (name, version) => [
    '// ==UserScript==', '// @name:en English', '// @name ' + name,
    '// @version ' + version, '// ==/UserScript==', '',
].join('\n');

test('标题使用默认脚本名称，拒绝错误的版本格式', () => {
    assert.deepEqual(metadata(source('脚本 A', '1.10.0')), { name: '脚本 A', version: '1.10.0' });
    for (const version of ['1.2', 'v1.2.3', '1.2.3/foo', '01.2.3']) {
        assert.throws(() => metadata(source('测试', version)), /@version/);
    }
});

test('按脚本发布、跳过重复版本、隔离变更记录并拒绝覆盖现有标签', t => {
    const cwd = process.cwd();
    const dir = mkdtempSync(join(tmpdir(), 'test-releases-'));
    t.after(() => {
        process.chdir(cwd);
        rmSync(dir, { recursive: true, force: true });
    });
    process.chdir(dir);
    const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'Release Test');
    git('config', 'user.email', 'test@example.invalid');
    git('config', 'commit.gpgsign', 'false');
    git('config', 'core.autocrlf', 'false');
    function commit(path, content, message) {
        writeFileSync(path, content);
        git('add', path);
        git('commit', '-qm', message);
        return git('rev-parse', 'HEAD');
    }

    mkdirSync('scripts/one', { recursive: true });
    mkdirSync('scripts/two');
    const one = 'scripts/one/one.user.js';
    const two = 'scripts/two/two.user.js';
    const first = commit(one, source('甲', '1.0.0'), '新增(one)：首次发布');
    const second = commit(two, source('乙', '1.0.0'), '功能(two)：另一个脚本');
    const published = new Set();
    const releases = plan(second, published);
    assert.deepEqual(releases.map(r => [r.title, r.tag, r.target]), [
        ['甲 v1.0.0', 'one-v1.0.0', second], ['乙 v1.0.0', 'two-v1.0.0', second],
    ]);
    assert.doesNotMatch(releases[0].body, /完整改动记录|另一个脚本/);
    git('tag', 'one-v1.0.0', first);
    const [backfill] = plan(second, published);
    assert.equal(backfill.target, first);
    assert.equal(backfill.tagged, true);
    git('tag', 'two-v1.0.0', second);
    for (const release of releases) {
        published.add(release.tag);
    }
    const docs = commit('scripts/one/README.md', '说明', '文档(one)：安装说明');
    assert.deepEqual(plan(docs, published), []);
    const conflict = commit(one, source('甲', '1.0.0') + 'void 0;\n', '修复(one)：修正行为');
    assert.throws(() => plan(conflict, published), /递增/);

    // 未发布的标签不能作为基线，工作区改动也不能进入发布附件。
    git('tag', 'one-v1.0.1', conflict);
    const next = commit(one, source('甲', '1.1.0'), '新增(one)：支持更多页面');
    writeFileSync(one, 'uncommitted');
    const [release] = plan(next, published);
    assert.equal(release.data.toString(), source('甲', '1.1.0'));
    assert.match(release.body, /one-v1\.0\.0\.\.\.one-v1\.1\.0/);
    assert.match(release.body, /新增功能[\s\S]*问题修复[\s\S]*其他变更/);
    assert.equal(release.body.match(/name="one-v1\.1\.0" open/g).length, 1);
    assert.doesNotMatch(release.body, /首次发布|另一个脚本|sha256/);
    git('tag', release.tag, first);
    assert.throws(() => plan(next, published), /标签指向不同提交/);
});
