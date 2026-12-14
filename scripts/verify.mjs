import fs from 'node:fs'

const files = [
  'package.json', 'index.js', 'client.js', 'cordis.patch.yml', 'README.md',
  'LICENSE', 'CHANGELOG.md', 'locale/zh.json', 'locale/en.json',
  'docs/DETAIL.md', '.github/workflows/release.yml',
]

let problems = 0
for (const file of files) {
  const bytes = fs.readFileSync(file)
  const bom = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf
  if (bom) { console.log(`  BOM: ${file}`); problems += 1 }
}
console.log(problems === 0 ? '  BOM: clean' : `  BOM: ${problems} file(s)`)

for (const file of ['package.json', 'locale/zh.json', 'locale/en.json']) {
  try {
    JSON.parse(fs.readFileSync(file, 'utf8'))
    console.log(`  JSON ok: ${file}`)
  } catch (error) {
    console.log(`  JSON FAIL: ${file}: ${error.message}`)
    problems += 1
  }
}

const host = fs.readFileSync('index.js', 'utf8')
const client = fs.readFileSync('client.js', 'utf8')
const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'))
console.log(`  version: ${manifest.version}`)
console.log(`  name: ${manifest.name}`)

const checks = {
  // persistence
  'persistence store path': host.includes("'dsh-changes', 'state.json'"),
  'loadStore': host.includes('const loadStore = ()'),
  'captureTurn': host.includes('const captureTurn = async'),
  'restoreDecisions': host.includes('restoreDecisions()'),
  'flush on dispose': host.includes("'dsh-changes: persisted state'"),
  // merging + single continuous diff
  'files merged by path': host.includes('const byPath = new Map()'),
  'review unit is the newest recording': host.includes('handled: latest?.handled === true'),
  'diff is one continuous list': host.includes('const hunks = diff.hunks.map') && host.includes('originTurn: origin.turn'),
  'annotations never reach a write': !host.includes('dshc-round'),
  // folding
  'file text endpoint exists': host.includes('const buildFileText = async'),
  'file text is bounded': host.includes('MAX_FILE_TEXT_BYTES'),
  // vcs
  'vcs says why it is unavailable': host.includes("code: 'no-vcs'") && host.includes('detected.reason'),
  'git refs command': host.includes("'git', 'log', '-20'"),
  'vcs baseline lists changed files': host.includes('const vcsChangedFiles = async'),
  'vcs baseline diffs one file': host.includes('const vcsFileDiff = async'),
  'unified diff parser': host.includes('const parseUnifiedDiff = (text)'),
  'untracked file is a whole-file add': host.includes('untracked: true'),
  'svn status warning is an error': host.includes('/svn: (warning|E\\d+)/i'),
  'svn status parsed by pattern': host.includes('(.{1,7})'),
  'vcs listing names its base': host.includes('svnWorkingCopyInfo'),
  'CRLF-safe line splitting': host.includes('split(/\\r?\\n/)'),
  'CRLF-safe status regex': host.includes('(.+?)\\r?$'),
  'a handled file settles every hunk': host.includes('const settled = record?.done === true'),
  'switch value is cached': host.includes('prefs.json') && host.includes('loadPrefs'),
  'cache read before services': host.includes('const cachedPrefs = loadPrefs()'),
  'no polling timer': !host.includes('native card re-assert failed'),
  're-applied on boot event': host.includes('app-boot/config-reload'),
  'checkpoints listed': host.includes('const buildCheckpoints = async'),
  'checkpoint rewind exists': host.includes('const rewindTo = async'),
  'rewind is previewed before writing': host.includes("case 'rewindPreview'"),
  'rewind restores the review state': host.includes('const restoreDecisionState ='),
  'review state is snapshotted per round': host.includes('record.statusAt['),
  'rewound rounds stay discarded': host.includes('const isDiscarded ='),
  'a rejection is redone on the way back': host.includes('const redoOne ='),
  'rewind refuses instead of guessing': host.includes("code: 'conflict', dryRun"),
  'rewind stops when a file cannot be restored': host.includes('failures.length > 0'),
  'decision clock is persisted': host.includes('hunksAt'),
  // The recorder never reports deletions, so a pending entry can outlive its file.
  'a vanished file is named, not thrown': host.includes('const MISSING_FILE ='),
  'missing reads are recognised': host.includes('const isMissingError ='),
  'bulk revert skips a vanished file': host.includes("result.code === 'missing'"),
  'a vanished creation settles itself': host.includes('alreadyGone: true'),
  // Rejecting a file must account for what was already rejected in it: the blocks
  // below moved up, and a round undone in full must not be undone again.
  'revert honours earlier hunk rejections': host.includes('shiftFor(diff.hunks, already, index)'),
  'a fully rejected round is not unwound twice': host.includes('allRejected'),
  'empty session returns the full shape': host.includes('pendingBatches: 0, files: 0, pending: 0, added: 0, deleted: 0 }'),
  'state reads totals defensively': host.includes('collected.totals?.pending ?? 0'),
}

for (const [label, present] of Object.entries(checks)) {
  console.log(`  ${present ? 'ok  ' : 'MISS'} ${label}`)
  if (!present) problems += 1
}

const clientChecks = {
  'bar uses merged file counts': client.includes('data?.totals') && client.includes("(data?.files ?? [])"),
  'no round badge in the bar': !client.includes("'bar.queueBadge'"),
  'no round chip in the file list': !client.includes("className: 'dshc-rounds'"),
  'one continuous diff body': client.includes("className: 'dshc-diff__body' }, rows"),
  'round tag rides in the hunk header': client.includes("className: 'dshc-hunk__round'"),
  'tag names the change ordinal': client.includes("'panel.roundShort': '第 {count} 次改动'") && client.includes('count: round'),
  'tag hidden for a single change': client.includes('showTag = rounds > 1'),
  'repeated tags deduped': client.includes('ordinal !== lastTagged'),
  'single line-number column': client.includes('dshc-line__no') && !client.includes('row.oldNo'),
  'rows fill the viewport width': client.includes('min-width:100%;width:max-content'),
  'turn survives in the tooltip': client.includes('turn: originTurn'),
  'no sticky rows in the diff': !client.includes('position:sticky'),
  'fold bar for unchanged lines': client.includes("className: 'dshc-fold'"),
  'folds before, between and after hunks': client.includes('pushFold') && client.includes('\'tail\''),
  'file text fetched for fold counts': client.includes('its line count decides'),
  'code text is hue-matched, lightness-shifted': client.includes('color-mix(in srgb, var(--dshc-marker) 58%'),
  'code text never uses a flat diff token': !client.includes('code-diff-added') && !client.includes('code-diff-deleted'),
  'gutter and sign carry the colour': client.includes('--dshc-marker') && client.includes('dshc-line__sign'),
  'baseline swaps the source, not the layout': client.includes('vcs-diff') && client.includes('vcs-info') && client.includes('const files = snapshotFiles') && !client.includes('const refList = h('),
  'vcs baseline is read-only': client.includes('panel.vcsReadOnly'),
  'diff branch guards the loading state': client.includes('if (shown === undefined)'),
  'vcs mode names the comparison base': client.includes('panel.vcsBaseSvn') && client.includes('panel.vcsBaseGit'),
  'bulk buttons follow the pending count': client.includes('pendingCount === 0 || vcsMode'),
  'list shows pending files only': client.includes('const visibleFiles = showHandled ? [...pendingFiles, ...handledFiles] : pendingFiles'),
  'handled files reachable behind a toggle': client.includes('panel.showHandled') && client.includes('setShowHandled'),
  'file rows carry their review state': client.includes("className: 'dshc-file__status'"),
  'rewind confirms with real numbers': client.includes("op: 'rewindPreview'") && client.includes("op: 'rewind'"),
  // A native <select> popup is painted by the OS, so the theme never reaches its
  // items; the panel draws its own list instead.
  'dropdown paints its own list': client.includes("className: 'dshc-dd__menu'"),
  'no native select is left': !client.includes("h(\n            'select'") && !client.includes("'select',"),
  'disabled entries look disabled': client.includes("'data-disabled'") && client.includes('.dshc-dd__item[data-disabled="true"]'),
  'the list hangs off the right edge': client.includes("'data-align': align === 'left' ? 'left' : 'right'"),
  'an unchosen value looks unset': client.includes("'data-placeholder'"),
  // A row answers "which file", not "where it lives": the name shows, the path is
  // the tooltip.
  'rows show a file name, not a path': client.includes('function baseName(')
    && client.includes('title: file.display }, baseName(file.display)'),
  'the panes can be stacked or side by side': client.includes("'data-layout': layout"),
  'the divider is draggable': client.includes("className: 'dshc-splitter'")
    && client.includes('setPointerCapture'),
  'the pane split is remembered': client.includes("'dsh-changes:view'"),
  // Stacked layout spends vertical space on rows nobody needs: chips wrap, and put
  // the name beside its own numbers.
  'the stacked list is a chip strip': client.includes("className: layout === 'stack' ? 'dshc-files dshc-chips'"),
  'a chip keeps name and numbers together': client.includes("className: 'dshc-chip__name'"),
  'each layout keeps its own split': client.includes('splitSide') && client.includes('splitStack'),
  'a long result never squeezes the count': client.includes('.dshc-bar__count{font-weight:600;white-space:nowrap}'),
  'vanished files are reported separately': client.includes('bar.droppedMissing'),
  // Two code paths report a bulk revert (the bar and the panel); both must know
  // about vanished files, which is exactly what one of them missed in 1.9.2.
  'both bulk-revert paths report vanished files': (client.match(/bar\.droppedMissing/g) ?? []).length >= 4,
  // The dock grows upward from the composer, so a list rendered *after* the bar
  // shoves the bar (and its toggle) up the moment it opens.
  'the file list renders above the bar': (() => {
    const from = client.indexOf('function ChangesBar')
    const to = client.indexOf('/** The right sidebar page')
    const body = client.slice(from, to)
    const main = body.slice(body.lastIndexOf('h(Styles),'))
    const list = main.indexOf("className: 'dshc-list'")
    const bar = main.indexOf("{ className: 'dshc-bar' },")
    return list >= 0 && bar >= 0 && list < bar
  })(),
}
for (const [label, present] of Object.entries(clientChecks)) {
  console.log(`  ${present ? 'ok  ' : 'MISS'} ${label}`)
  if (!present) problems += 1
}

process.exit(problems === 0 ? 0 : 1)
