const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { mkdtempSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { basename, join } = require('node:path');

const repository = process.env.GITHUB_REPOSITORY || 'zhiqiangme/UserScripts';
const project = 'https://github.com/' + repository;
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const lines = text => text.split(/\r?\n/).filter(Boolean);

function metadata(source) {
    const header = source.match(/^\/\/ ==UserScript==\r?\n([\s\S]*?)^\/\/ ==\/UserScript==/m)?.[1];
    const field = key => header?.match(new RegExp('^//[ \\t]+@' + key + '[ \\t]+(.+)$', 'm'))?.[1].trim();
    const name = field('name');
    const version = field('version');
    if (!name || !/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
        throw new Error('安装文件需要 @name 和三段数字形式的 @version');
    }
    return { name, version };
}

function notes({ title, tag, previous, file, commits }) {
    const groups = { 新增功能: [], 问题修复: [], 其他变更: [] };
    for (const line of commits) {
        const [sha, subject] = [line.slice(0, 40), line.slice(41)];
        const prefix = subject.match(/^([\p{L}]+)(?:[(（][^)）]+[)）])?[：:]\s*/u);
        const type = prefix?.[1];
        // 本仓库历史提交使用“新增”表示功能。
        const group = type === '功能' || type === '新增' ? '新增功能' : type === '修复' ? '问题修复' : '其他变更';
        const summary = subject.slice(prefix?.[0].length || 0).replace(/[\\`*_[\]<>]/g, '\\$&');
        groups[group].push('- ' + summary + ' ([`' + sha.slice(0, 7) + '`](' + project + '/commit/' + sha + '))');
    }

    const parts = ['## ' + title];
    for (const [label, items] of Object.entries(groups)) {
        if (!items.length) continue;
        const open = label === '新增功能' ? ' open' : '';
        parts.push('<details name="' + tag + '"' + open + '>\n<summary><strong>' + label + '</strong></summary>',
            items.join('\n'), '</details>');
    }
    if (previous) {
        parts.push('[完整改动记录（' + previous + '…' + tag + '）](' + project + '/compare/' + previous + '...' + tag + ')');
    }
    parts.push('## 下载地址', '- [' + file + '](' + project + '/releases/download/' + tag + '/' + file + ')');
    return parts.join('\n\n') + '\n';
}

function plan(ref, published) {
    const files = lines(git('ls-tree', '-r', '--name-only', ref, '--', 'scripts/'));
    const releases = [];
    const seen = new Set();
    for (const path of files.filter(path => path.endsWith('.user.js'))) {
        const slug = path.match(/^scripts\/([a-z0-9][a-z0-9_-]*)\/[a-z0-9][a-z0-9_-]*\.user\.js$/)?.[1];
        if (!slug) throw new Error('无法识别脚本路径 ' + path);
        if (seen.has(slug)) throw new Error('每个目录只允许一个安装文件 ' + slug);
        seen.add(slug);
        // 从 Git 对象读取字节，避免工作区的换行转换改变安装包及其校验值。
        const data = execFileSync('git', ['show', ref + ':' + path], { maxBuffer: 16 * 1024 * 1024 });
        const { name, version } = metadata(data.toString('utf8'));
        const prefix = slug + '-v';
        const tag = prefix + version;
        const tags = lines(git('tag', '--list', '--sort=-version:refname', prefix + '*'));
        if (published.has(tag)) {
            if (!tags.includes(tag) || git('rev-parse', tag + ':' + path) !== git('rev-parse', ref + ':' + path)) {
                throw new Error(tag + ' 已发布，请检查标签或递增 @version，不能替换已发布文件');
            }
            console.log('已发布，跳过 ' + tag);
            continue;
        }

        // 让 Actions 为本次测试的提交创建新标签。补发历史标签时只接受内容一致的祖先。
        const tagged = tags.includes(tag);
        const target = tagged ? git('rev-list', '-1', tag) : ref;
        if (tagged && (!git('tag', '--merged', ref, '--list', tag)
            || git('rev-parse', tag + ':' + path) !== git('rev-parse', ref + ':' + path))) {
            throw new Error('标签指向不同提交或脚本内容不一致 ' + tag);
        }
        const reachable = new Set(lines(git('tag', '--merged', target, '--list', prefix + '*')));
        const previous = tags.find(t => published.has(t) && reachable.has(t) && /^\d+\.\d+\.\d+$/.test(t.slice(prefix.length)));
        if (previous && version.localeCompare(previous.slice(prefix.length), 'en', { numeric: true }) <= 0) {
            throw new Error('脚本版本必须高于 ' + previous);
        }
        const range = previous ? previous + '..' + target : target;
        const commits = lines(git('log', '--format=%H %s', range, '--', 'scripts/' + slug + '/', 'tests/' + slug + '.test.cjs'));
        const title = name + ' v' + version;
        const file = basename(path);
        releases.push({ title, tag, target, tagged, file, data, body: notes({ title, tag, previous, file, commits }) });
    }
    return releases;
}

function publish({ title, tag, target, tagged, file, data, body }) {
    const dir = mkdtempSync(join(tmpdir(), 'userscript-release-'));
    try {
        const asset = join(dir, file);
        const markdown = join(dir, 'notes.md');
        writeFileSync(asset, data);
        writeFileSync(asset + '.sha256', createHash('sha256').update(data).digest('hex') + '  ' + file + '\n');
        writeFileSync(markdown, body);
        // gh 在发布时为指定 SHA 创建缺失的标签，无需给 checkout 持久写权限。
        const targetArgs = tagged ? ['--verify-tag'] : ['--target', target];
        console.log(gh('release', 'create', tag, asset, asset + '.sha256', '--repo', repository,
            ...targetArgs, '--title', title, '--notes-file', markdown));
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}

if (require.main === module) {
    const args = process.argv.slice(2);
    const publishNow = args[0] === '--publish';
    if (publishNow) args.shift();
    if (args.length > 1 || (args.length && !/^[a-f0-9]{40}$/.test(args[0]))) throw new Error('可选参数为完整的提交 SHA');
    const ref = args[0] || git('rev-parse', 'HEAD');
    const published = new Set(lines(gh('api', '--paginate', 'repos/' + repository + '/releases?per_page=100',
        '--jq', '.[] | select(.draft == false and .prerelease == false) | .tag_name')));
    for (const release of plan(ref, published)) {
        console.log(release.tag, release.target, release.title);
        if (publishNow) publish(release);
        else console.log(release.body);
    }
}

module.exports = { metadata, notes, plan };
