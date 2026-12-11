// Run from any directory with Node 22+. See DEPLOYMENT.md.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const fragmentPath = path.join(__dirname, 'firestore.threefronts.rules');
const startMarker = '    // BEGIN TRIPLE FRONTIER RULES';
const endMarker = '    // END TRIPLE FRONTIER RULES';

// Keep offsets aligned while looking for rule declarations outside comments and strings.
function codeOnly(text) {
  return text.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g,
    token => token.replace(/[^\n]/g, ' '));
}

function topMatches(body) {
  const matches = [];
  const tokens = /\bmatch\s+\/([^\s]+)\s*\{|\{|\}/g;
  let depth = 0;
  let match;
  for (let token; (token = tokens.exec(body)); ) {
    if (token[0] === '}') {
      if (--depth < 0) break;
      if (depth === 0 && match) {
        matches.push({ path: match.path, body: body.slice(match.start, token.index) });
        match = null;
      }
    } else {
      if (token[1] && depth === 0) match = { path: token[1], start: tokens.lastIndex };
      depth++;
    }
  }
  return matches;
}

function mergeRules(base, fragment) {
  const newline = base.includes('\r\n') ? '\r\n' : '\n';
  const block = [startMarker, ...fragment.trim().split(/\r?\n/).map(line => line ? '    ' + line : ''), endMarker].join(newline);
  const start = base.indexOf(startMarker);
  const end = base.indexOf(endMarker);
  let source = base;
  if (start !== -1 || end !== -1) {
    if (start < 0 || end <= start || start !== base.lastIndexOf(startMarker) || end !== base.lastIndexOf(endMarker)) {
      throw Error('The existing Triple Frontier rules markers are incomplete or duplicated.');
    }
    source = base.slice(0, start) + base.slice(end + endMarker.length);
  }
  const code = codeOnly(source);
  const anchors = [...code.matchAll(/\bmatch\s+\/databases\/\{[a-zA-Z_]\w*\}\/documents\s*\{/g)];
  if (anchors.length !== 1) throw Error('Expected one Firestore documents scope in the destination rules.');

  const dbTail = code.slice(anchors[0].index + anchors[0][0].length);
  const existing = topMatches(dbTail);
  const newCollections = topMatches(codeOnly(fragment)).map(m => m.path.split('/')[0]);
  if (!newCollections.length) throw Error('Expected collection rules in the Triple Frontier fragment.');
  const collisions = newCollections.filter(name => existing.some(m => m.path.split('/')[0] === name));
  if (collisions.length) throw Error('Unmarked rules already define ' + [...new Set(collisions)].join(', ') + '. Reconcile those rules first.');
  // Because Firestore grants are additive, a global allow could expose private hands or ranked results.
  for (const m of existing) {
    if (m.path.startsWith('{') && !/^\s*(?:allow\s+[\w\s,]+:\s*if\s+false\s*;\s*)*$/.test(m.body)) {
      throw Error('A top-level wildcard could grant access to private match data. Scope its grants before release.');
    }
  }
  if (start !== -1) return base.slice(0, start) + block + base.slice(end + endMarker.length);
  const position = anchors[0].index + anchors[0][0].length;
  return base.slice(0, position) + newline + block + newline + base.slice(position);
}

function main(args) {
  const fragment = fs.readFileSync(fragmentPath, 'utf8');
  if (args[0] === '--merge' && args.length === 3) {
    const merged = mergeRules(fs.readFileSync(args[1], 'utf8'), fragment);
    fs.writeFileSync(args[2], merged);
    return;
  }
  throw Error('Usage: node deploy.cjs --merge INPUT OUTPUT');
}
if (require.main === module) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = { mergeRules };
