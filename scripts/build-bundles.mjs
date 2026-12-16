import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');

function minifyCss(src) {
    let out = '';
    let i = 0;
    const len = src.length;
    let inString = false;
    let quote = '';

    while (i < len) {
        const ch = src[i];
        const next = src[i + 1];

        if (inString) {
            out += ch;
            if (ch === '\\' && i + 1 < len) {
                out += src[++i];
            } else if (ch === quote) {
                inString = false;
            }
            i++;
            continue;
        }

        if (ch === '"' || ch === "'") {
            inString = true;
            quote = ch;
            out += ch;
            i++;
            continue;
        }

        if (ch === '/' && next === '*') {
            i += 2;
            while (i < len && !(src[i] === '*' && src[i + 1] === '/')) i++;
            i += 2;
            continue;
        }

        if (/\s/.test(ch)) {
            let j = i + 1;
            while (j < len && /\s/.test(src[j])) j++;
            const prevOut = out[out.length - 1] || '';
            const nextChar = src[j] || '';
            const dropSpace =
                '{};:,>~+'.includes(prevOut) ||
                '{};:,>~+!'.includes(nextChar) ||
                out === '';
            if (!dropSpace) out += ' ';
            i = j;
            continue;
        }

        out += ch;
        i++;
    }

    return out.replace(/;}/g, '}').trim();
}

function stripJsCommentsAndIndent(src) {
    let out = '';
    let i = 0;
    const len = src.length;
    let state = 'code'; // code | sq | dq | tpl | line_comment | block_comment
    let prevNonWs = '';

    const canStartRegex = (p) => !p || '(=,:;!?[&|+-*~/%^{}\n'.includes(p);

    while (i < len) {
        const ch = src[i];
        const next = src[i + 1];

        if (state === 'line_comment') {
            if (ch === '\n') {
                state = 'code';
                out += '\n';
            }
            i++;
            continue;
        }

        if (state === 'block_comment') {
            if (ch === '*' && next === '/') {
                state = 'code';
                i += 2;
            } else {
                i++;
            }
            continue;
        }

        if (state === 'sq' || state === 'dq' || state === 'tpl') {
            out += ch;
            if (ch === '\\' && i + 1 < len) {
                out += src[++i];
            } else if (
                (state === 'sq' && ch === "'") ||
                (state === 'dq' && ch === '"') ||
                (state === 'tpl' && ch === '`')
            ) {
                state = 'code';
                prevNonWs = ch;
            }
            i++;
            continue;
        }

        // state === 'code'
        if (ch === '/' && next === '/') {
            state = 'line_comment';
            i += 2;
            continue;
        }
        if (ch === '/' && next === '*') {
            state = 'block_comment';
            i += 2;
            continue;
        }
        if (ch === "'") {
            state = 'sq';
            out += ch;
            i++;
            continue;
        }
        if (ch === '"') {
            state = 'dq';
            out += ch;
            i++;
            continue;
        }
        if (ch === '`') {
            state = 'tpl';
            out += ch;
            i++;
            continue;
        }
        if (ch === '/' && canStartRegex(prevNonWs)) {
            out += ch;
            i++;
            let inClass = false;
            while (i < len) {
                const rc = src[i];
                out += rc;
                if (rc === '\\' && i + 1 < len) {
                    out += src[++i];
                } else if (rc === '[') {
                    inClass = true;
                } else if (rc === ']' && inClass) {
                    inClass = false;
                } else if (rc === '/' && !inClass) {
                    i++;
                    break;
                }
                i++;
            }
            prevNonWs = '/';
            continue;
        }

        if (!/\s/.test(ch)) prevNonWs = ch;
        out += ch;
        i++;
    }

    return out
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .join('\n');
}

const cssBundle = minifyCss(
    fs.readFileSync(path.join(root, 'css/style.css'), 'utf8') +
    '\n' +
    fs.readFileSync(path.join(root, 'css/themes.css'), 'utf8')
);
const cssOutPath = path.join(root, 'css/bundle.min.css');
fs.writeFileSync(cssOutPath, cssBundle, 'utf8');

const jsBundle = stripJsCommentsAndIndent(
    fs.readFileSync(path.join(root, 'js/physics.js'), 'utf8') +
    '\n' +
    fs.readFileSync(path.join(root, 'js/app.js'), 'utf8')
);
const jsOutPath = path.join(root, 'js/bundle.min.js');
fs.writeFileSync(jsOutPath, jsBundle, 'utf8');

execFileSync(process.execPath, ['--check', jsOutPath], { stdio: 'inherit' });

const origCss = fs.statSync(path.join(root, 'css/style.css')).size + fs.statSync(path.join(root, 'css/themes.css')).size;
const minCss = fs.statSync(cssOutPath).size;
const origJs = fs.statSync(path.join(root, 'js/physics.js')).size + fs.statSync(path.join(root, 'js/app.js')).size;
const minJs = fs.statSync(jsOutPath).size;

console.log(`CSS bundle: ${origCss} B -> ${minCss} B`);
console.log(`JS bundle:  ${origJs} B -> ${minJs} B (node --check OK)`);
