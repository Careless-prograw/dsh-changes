/**
 * Changes（变更）— browser half.
 *
 * Two surfaces, both fed by the Host half over same-origin loopback routes:
 *   - a review bar above the composer (`conversation.input.dock`) that is the
 *     plugin's only change hint, and disappears once nothing is pending;
 *   - a "Changes" page in the right sidebar (`sidebar.right.pane.tab`) that
 *     reviews one file's hunks, switches review baseline, and rolls the
 *     workspace back to a Git commit or an SVN revision.
 *
 * Plain-JavaScript bundle: React comes from the browser module table, and the
 * module registers itself into the page's module loader.
 */
window.__ModuleLoader__.load({
  id: 'dsh-changes',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } = React

    const TAB_ID = 'dsh-changes'
    const KIND = 'changes'
    const BAR_ID = 'dsh-changes-bar'
    const NS = '/dsh-changes'

    // ------------------------------------------------------------------ copy

    const DICT = {
      zh: {
        'bar.pending': '{count} 个文件待审查',
        'bar.keepAll': '全部保留',
        'bar.dropAll': '全部撤销',
        'bar.keep': '保留',
        'bar.drop': '撤销',
        'bar.confirmAll': '撤销全部 {count} 个文件的改动？会写回文件，且不可恢复。',
        'bar.expand': '展开文件清单',
        'bar.collapse': '收起文件清单',
        'bar.binaryOnly': '二进制文件只能保留',
        'bar.oversizedOnly': '文件过大，只能保留',
        'bar.failed': '操作失败',
        'bar.retry': '重试',
        'bar.droppedSome': '已撤销 {handled} 个文件，{skipped} 个二进制 / 超大文件只能保留',
        'bar.droppedMissing': '已撤销 {handled} 个文件；{missing} 个文件已不在磁盘上（可能被删除或改名），无法撤销——单独「接受」可清掉这些条目',
        'bar.empty': '本会话改动已全部处理',
        'bar.broken': '变更记录器不可用，暂时无法提供改动提示',
        'bar.keepOne': '已保留 {name}',
        'bar.dropOne': '已撤销 {name}',
        'bar.keptAll': '已保留全部改动',
        'bar.droppedAll': '已撤销全部改动',
        'tab.title': '变更',
        'tab.guide': '审查本轮改动的文件与改动块，接受或撤销',
        'panel.empty': '暂无改动',
        'panel.loading': '加载中…',
        'panel.allHandled': '✓ 已全部处理',
        'panel.acceptAll': '全部接受',
        'panel.rejectAll': '全部拒绝',
        'panel.rollback': '整区回退',
        'panel.baseline': '基线：{name}',
        'panel.accept': '接受',
        'panel.reject': '拒绝',
        'panel.hunkProgress': '块 {index} / {total}',
        'panel.turn': '第 {turn} 轮',
        'panel.binary': '二进制文件，不展示 diff',
        'panel.oversized': '文件过大，不展示 diff',
        'panel.coarse': '该文件差异已降级为整文件替换，只支持文件级处置',
        'panel.noHunks': '该文件没有可逐块审查的改动',
        'panel.handled': '已处理',
        'panel.failed': '操作失败',
        'panel.loadFailed': '加载失败',
        'panel.diffUnavailable': '差异不可用',
        'panel.baselineLabel': '审查基线',
        'panel.pickRefFirst': '先选择一个版本点',
        'panel.refTooMany': '仅显示前 {shown} 个，还有 {rest} 个',
        'panel.rounds': '{count} 轮改动',
        'diff.folded': '⋯ 未改动的 {count} 行',
        'diff.expand': '展开未改动的行',
        'diff.fold': '收起未改动的行',
        'diff.foldHint': '收起',
        'diff.foldUnavailable': '内容过大，未提供文件全文',
        'diff.foldedUnknown': '⋯ 未改动的 {count} 行',
        'panel.round': '第 {turn} 轮改动',
        'panel.roundShort': '第 {count} 次改动',
        'panel.roundHint': '这一块来自对该文件的第 {count} 次改动（发生在对话第 {turn} 轮）',
        'panel.coarseTag': '整文件替换',
        'panel.restored': '来自上一次运行的存档',
        'panel.restoredBadge': '存档',
        'panel.rollbackHint': '整区回退会把工作区强制对齐到所选版本，丢弃其后的所有改动。先切换到 Git / SVN 基线并选择版本点。',
        'panel.rollbackConfirm': '把工作区强制对齐到 {ref}？这会丢弃该版本之后的所有改动，且不可恢复。',
        'panel.rolledBack': '已回退到 {ref}',
        'panel.refEmpty': '没有可用的版本点',
        'panel.refPick': '选择一个版本点查看其改动',
        'panel.vcsMissing': '当前工作目录不是 Git / SVN 仓库',
        'panel.drift': '文件已漂移',
        'panel.reload': '重新加载',
        'base.snapshot': '会话快照',
        'base.git': 'Git commit',
        'base.svn': 'SVN 版本',
        'err.no-recorder': '变更记录器不可用',
        'err.no-vcs': '未检测到版本控制',
        'cfg.title': 'DSH 原生交付卡片',
        'cfg.desc': '隐藏 DSH 原生的会话内「已编辑 N 个文件」变更卡片，让待审条成为唯一的变更提示。',
        'cfg.note': '该卡片与「交付卡片」「正文文件提及」「原生变更审查 tab」同属原生包 dsh-client-ui-deliverables，关闭时会一并隐藏；本插件的待审条与右侧面板不受影响。改动后本插件重启一次即生效，停用或卸载会自动恢复。',
        'cfg.hidden': '隐藏',
        'cfg.shown': '显示',
        'cfg.noChannel': '本页未提供配置读写通道',
        'cfg.readOnly': '当前 profile 无法保存配置',
        'cfg.saveFailed': '保存失败，开关已回弹',
        'panel.vcsReadOnly': 'VCS 基线只做对比查看；接受 / 撤销请切回「会话快照」',
        'panel.vcsBase': '与 {base} 比较',
        'panel.vcsBaseSvn': '与 SVN BASE 比较 · r{revision} · {url}',
        'panel.vcsBaseGit': '与 Git HEAD 比较 · {revision} · 分支 {branch}',
        'panel.noVcsChanges': '该工作副本相对基线没有本地改动',
        'panel.showHandled': '显示已处理的 {count} 个文件',
        'panel.hideHandled': '隐藏已处理的文件',
        'panel.pendingOnly': '暂无待审改动',
        'panel.checkpointLabel': '检查点',
        'panel.checkpointHint': '把整份变更列表退回到某一轮结束时的状态：内容、待审/已接受/已拒绝一并还原',
        'panel.checkpointPick': '回退到…',
        'panel.checkpointItem': '第 {turn} 轮 · {files} 个文件',
        'panel.checkpointItemHint': '把整份变更退回第 {turn} 轮结束时的状态（内容与待审/已接受/已拒绝一并还原）',
        'panel.checkpointGo': '回退到此步骤',
        'panel.checkpointConfirm': '回退到第 {turn} 轮结束时的状态？\n\n回退后：{pending} 个待审 · {accepted} 个已接受 · {rejected} 个已拒绝 · {partial} 个部分接受\n移除 {removed} 个文件（第 {turn} 轮之后才出现的改动，新建的文件会被删除）\n改写 {rewritten} 个文件的内容\n\n第 {turn} 轮之后的改动与审查决定都会丢失，且不可撤销。',
        'panel.checkpointDone': '已回退到第 {turn} 轮：{pending} 个文件待审',
        'panel.checkpointNone': '第 {turn} 轮没有可回退的改动',
        'panel.statusPending': '待审',
        'panel.statusAccepted': '已接受',
        'panel.statusRejected': '已拒绝',
        'panel.statusPartial': '部分接受',
        'panel.layoutLabel': '面板布局',
        'panel.layoutSide': '左右',
        'panel.layoutStack': '上下',
        'panel.layoutSideHint': '文件列表与 diff 左右并排',
        'panel.layoutStackHint': '文件列表在上、diff 在下，窄面板更好读',
        'panel.resize': '调整面板大小',
        'panel.resizeHint': '拖动这条分隔线调整两个面板的大小（聚焦后也可用方向键）',
      },
      en: {
        'bar.pending': '{count} files to review',
        'bar.keepAll': 'Keep all',
        'bar.dropAll': 'Revert all',
        'bar.keep': 'Keep',
        'bar.drop': 'Revert',
        'bar.confirmAll': 'Revert all {count} changed files? This writes to disk and cannot be undone.',
        'bar.expand': 'Show changed files',
        'bar.collapse': 'Hide changed files',
        'bar.binaryOnly': 'A binary file can only be kept',
        'bar.oversizedOnly': 'A file this large can only be kept',
        'bar.failed': 'The action failed',
        'bar.retry': 'Retry',
        'bar.droppedSome': 'Reverted {handled} files; {skipped} binary or oversized files can only be kept',
        'bar.droppedMissing': 'Reverted {handled} files; {missing} are no longer on disk (deleted or renamed), so they cannot be reverted — accept them individually to clear them',
        'bar.empty': 'Every change in this session has been handled',
        'bar.broken': 'The change recorder is unavailable, so there is nothing to review',
        'bar.keepOne': 'Kept {name}',
        'bar.dropOne': 'Reverted {name}',
        'bar.keptAll': 'Kept every change',
        'bar.droppedAll': 'Reverted every change',
        'tab.title': 'Changes',
        'tab.guide': "Review this turn's changed files and hunks, then accept or revert them",
        'panel.empty': 'No changes',
        'panel.loading': 'Loading…',
        'panel.allHandled': '✓ All handled',
        'panel.acceptAll': 'Accept all',
        'panel.rejectAll': 'Reject all',
        'panel.rollback': 'Roll back',
        'panel.baseline': 'Baseline: {name}',
        'panel.accept': 'Accept',
        'panel.reject': 'Reject',
        'panel.hunkProgress': 'Hunk {index} / {total}',
        'panel.turn': 'Turn {turn}',
        'panel.binary': 'Binary file, no diff shown',
        'panel.oversized': 'File too large, no diff shown',
        'panel.coarse': 'This comparison degraded to whole-file replacement, so only file-level actions apply',
        'panel.noHunks': 'This file has no reviewable hunks',
        'panel.handled': 'Handled',
        'panel.failed': 'The action failed',
        'panel.loadFailed': 'Could not load',
        'panel.diffUnavailable': 'The comparison is unavailable',
        'panel.baselineLabel': 'Review baseline',
        'panel.pickRefFirst': 'Pick a version point first',
        'panel.refTooMany': 'Showing the first {shown}; {rest} more',
        'panel.rounds': '{count} rounds',
        'diff.folded': '⋯ {count} unchanged line(s)',
        'diff.expand': 'Expand unchanged lines',
        'diff.fold': 'Collapse unchanged lines',
        'diff.foldHint': 'collapse',
        'diff.foldUnavailable': 'File text unavailable for this size',
        'diff.foldedUnknown': '⋯ {count} unchanged line(s)',
        'panel.round': 'Turn {turn}',
        'panel.roundShort': 'change {count}',
        'panel.roundHint': 'From change {count} to this file (conversation turn {turn})',
        'panel.coarseTag': 'whole-file',
        'panel.restored': 'Restored from a previous run',
        'panel.restoredBadge': 'restored',
        'panel.rollbackHint': 'Rolling back forces the workspace onto the chosen version and discards everything after it. Switch to a Git / SVN baseline and pick a version point first.',
        'panel.vcsReadOnly': 'A VCS baseline is read-only comparison; switch back to the session snapshot to accept or revert',
        'panel.vcsBase': 'compared with {base}',
        'panel.vcsBaseSvn': 'Compared with SVN BASE · r{revision} · {url}',
        'panel.vcsBaseGit': 'Compared with Git HEAD · {revision} · branch {branch}',
        'panel.noVcsChanges': 'The working copy has no local changes against the base',
        'panel.showHandled': 'Show {count} handled file(s)',
        'panel.hideHandled': 'Hide handled files',
        'panel.pendingOnly': 'Nothing left to review',
        'panel.checkpointLabel': 'Checkpoint',
        'panel.checkpointHint': 'Put the whole change list back to how it stood at the end of a round — content and review state together',
        'panel.checkpointPick': 'Rewind to…',
        'panel.checkpointItem': 'turn {turn} · {files} files',
        'panel.checkpointItemHint': 'Rewind the whole review to how it stood at the end of turn {turn} (content and pending / accepted / rejected together)',
        'panel.checkpointGo': 'Rewind to this round',
        'panel.checkpointConfirm': 'Rewind to the end of turn {turn}?\n\nAfterwards: {pending} pending · {accepted} accepted · {rejected} rejected · {partial} partly accepted\n{removed} file(s) removed (changes that appeared after turn {turn}; files created then are deleted)\n{rewritten} file(s) rewritten\n\nChanges and review decisions made after turn {turn} are lost, and this cannot be undone.',
        'panel.checkpointDone': 'Rewound to turn {turn}: {pending} file(s) pending',
        'panel.checkpointNone': 'Turn {turn} has no changes to rewind to',
        'panel.statusPending': 'pending',
        'panel.statusAccepted': 'accepted',
        'panel.statusRejected': 'rejected',
        'panel.statusPartial': 'partly accepted',
        'panel.layoutLabel': 'Pane layout',
        'panel.layoutSide': 'Side by side',
        'panel.layoutStack': 'Stacked',
        'panel.layoutSideHint': 'File list and diff side by side',
        'panel.layoutStackHint': 'File list above, diff below — easier in a narrow pane',
        'panel.resize': 'Resize the panes',
        'panel.resizeHint': 'Drag this divider to resize the two panes (or focus it and use the arrow keys)',
        'panel.rollbackConfirm': 'Force the workspace to {ref}? Every change after that version is discarded and cannot be recovered.',
        'panel.rolledBack': 'Rolled back to {ref}',
        'panel.refEmpty': 'No version points',
        'panel.refPick': 'Pick a version point to see its changes',
        'panel.vcsMissing': 'This working directory is not a Git / SVN repository',
        'panel.drift': 'The file drifted',
        'panel.reload': 'Reload',
        'base.snapshot': 'Session snapshot',
        'base.git': 'Git commit',
        'base.svn': 'SVN revision',
        'err.no-recorder': 'The change recorder is unavailable',
        'err.no-vcs': 'No version control detected',
        'cfg.title': 'DSH native delivery cards',
        'cfg.desc': "Hide DSH's native in-conversation \"edited N files\" card so the review bar is the only change hint.",
        'cfg.note': "That card shares a package with the delivery cards, the inline file mentions, and the native changes-review tab, so hiding it hides those too; this plugin's bar and panel are unaffected. The change applies after this plugin restarts once, and stopping or removing the plugin restores the card.",
        'cfg.hidden': 'Hidden',
        'cfg.shown': 'Shown',
        'cfg.noChannel': 'This page does not offer configuration access',
        'cfg.readOnly': 'This profile cannot save configuration',
        'cfg.saveFailed': 'Could not save; the switch reverted',
      },
    }

    function fill(template, params) {
      if (params === undefined) return template
      let text = template
      for (const key of Object.keys(params)) text = text.split(`{${key}}`).join(String(params[key]))
      return text
    }

    // ----------------------------------------------------------------- state

    /** Shared selection: the bar asks the panel to show one file. */
    function createStore(initial) {
      let state = initial
      const listeners = new Set()
      return {
        get: () => state,
        set(patch) {
          state = { ...state, ...patch }
          for (const listener of listeners) listener()
        },
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
      }
    }

    const focusStore = createStore({ path: '', rev: 0 })
    const localeStore = createStore({ rev: 0 })

    /** Bound at activation; every component reads it lazily so a reload rebinds cleanly. */
    const runtime = {
      translate: (key, params) => fill(DICT.zh[key] ?? key, params),
      openPanel: () => {},
      reload: () => {},
      /** Resolved lazily: the client service may arrive after this module loads. */
      configForms: () => undefined,
    }

    function t(key, params) {
      return runtime.translate(key, params)
    }

    function useStore(store) {
      return useSyncExternalStore(store.subscribe, store.get, store.get)
    }

    // ------------------------------------------------------------------ http

    function urlOf(endpoint, params) {
      const query = new URLSearchParams()
      for (const key of Object.keys(params ?? {})) {
        const value = params[key]
        if (value !== undefined && value !== null && value !== '') query.set(key, String(value))
      }
      const suffix = query.toString()
      return `${NS}/${endpoint}${suffix === '' ? '' : `?${suffix}`}`
    }

    async function readJson(response) {
      const text = await response.text()
      if (text.trim() === '') return { ok: false, error: `HTTP ${response.status}` }
      try {
        return JSON.parse(text)
      } catch {
        return { ok: false, error: `HTTP ${response.status}` }
      }
    }

    async function fetchJson(endpoint, params) {
      const response = await fetch(urlOf(endpoint, params), {
        headers: { accept: 'application/json' },
        credentials: 'same-origin',
      })
      const data = await readJson(response)
      if (data?.ok === false && typeof data.error === 'string') return data
      return data
    }

    async function sendAction(payload) {
      const response = await fetch(`${NS}/act`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      })
      return readJson(response)
    }

    /**
     * Poll one endpoint while the surface is mounted.
     * Background windows are throttled by the browser, so a hidden page polls
     * far less often and refreshes as soon as it is visible again.
     */
    function useLive(enabled, sessionId, endpoint, params, intervalMs, nonce) {
      const [state, setState] = useState({ loading: true, data: undefined, error: '' })
      const key = useMemo(() => JSON.stringify(params ?? null), [JSON.stringify(params ?? null)])

      useEffect(() => {
        if (!enabled || sessionId === '') return undefined
        let alive = true
        let timer = 0
        let inFlight = false

        const schedule = (delay) => {
          clearTimeout(timer)
          const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden'
          timer = setTimeout(run, hidden ? Math.max(delay, 8000) : delay)
        }

        async function run() {
          if (!alive || inFlight) return
          inFlight = true
          try {
            const data = await fetchJson(endpoint, { sessionId, ...(params ?? {}) })
            if (alive) setState({ loading: false, data, error: '' })
          } catch (error) {
            if (alive) {
              setState((previous) => ({
                loading: false,
                data: previous.data,
                error: error instanceof Error ? error.message : String(error),
              }))
            }
          } finally {
            inFlight = false
            if (alive) schedule(intervalMs)
          }
        }

        run()
        const onVisible = () => {
          if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
          clearTimeout(timer)
          run()
        }
        if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible)
        if (typeof window !== 'undefined') window.addEventListener('focus', onVisible)
        return () => {
          alive = false
          clearTimeout(timer)
          if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible)
          if (typeof window !== 'undefined') window.removeEventListener('focus', onVisible)
        }
      }, [enabled, sessionId, endpoint, key, intervalMs, nonce])

      return state
    }

    // ----------------------------------------------------------------- styles

    const CSS = `
/* Matches the composer card it sits above: the dock renders inside the
   composer stack, whose children constrain themselves to this same axis. */
.dshc-dock{width:100%;max-width:var(--dsh-composer-card-max-width,952px);margin-inline:auto;box-sizing:border-box}
.dshc-bar{display:flex;align-items:center;gap:8px;padding:6px 8px;border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-bg-layer-1,#1f2024);color:var(--dsw-alias-label-primary,#f2f3f5);font-size:13px;line-height:1.5}
.dshc-bar__icon{width:24px;height:24px;flex:none;display:grid;place-items:center;border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary,#9aa0ad);cursor:pointer;padding:0}
.dshc-bar__icon:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));color:var(--dsw-alias-label-primary,#f2f3f5)}
.dshc-bar__label{display:inline-flex;align-items:center;gap:6px;padding:3px 6px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:inherit;font:inherit;cursor:pointer;flex:none}
.dshc-bar__label:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.dshc-bar__count{font-weight:600;white-space:nowrap}
/* A long result message must not squeeze the count into one character per line:
   the label keeps its width and the message is the part that gets shortened. */
.dshc-bar .dshc-bad,.dshc-bar .dshc-ok{flex:0 1 auto;min-width:0;max-width:46%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshc-chev{font-size:10px;color:var(--dsw-alias-label-secondary,#9aa0ad)}
.dshc-stats{display:flex;gap:8px;font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:11.5px}
.dshc-plus{color:var(--dsw-alias-state-success-primary,#57c56f)}
.dshc-minus{color:var(--dsw-alias-state-error-primary,#f07070)}
.dshc-spacer{flex:1}
.dshc-act{padding:5px 12px;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:inherit;font:inherit;cursor:pointer;white-space:nowrap}
.dshc-act:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.dshc-act--primary{background:var(--dsw-alias-button-contrast-fill,#f2f3f5);color:var(--dsw-alias-label-primary-inverted,#17181c);font-weight:600}
.dshc-act--primary:hover{background:var(--dsw-alias-button-contrast-fill,#ffffff);filter:brightness(1.04)}
.dshc-act:disabled,.dshc-btn:disabled,.dshc-mini:disabled{opacity:.45;cursor:default}
/* The list sits *above* the bar, so the gap belongs under it: the bar stays put
   when the list opens, and the pointer never has to chase the toggle. */
.dshc-list{margin-bottom:8px;border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-bg-layer-1,#1f2024);overflow:hidden;max-height:236px;overflow-y:auto}
.dshc-row{display:flex;align-items:center;gap:10px;padding:7px 12px;border-top:1px solid var(--dsw-alias-border-l2,#303239);font-size:12px}
.dshc-row:first-child{border-top:0}
.dshc-row:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.dshc-row__open{display:flex;align-items:center;gap:10px;flex:1;min-width:0;padding:0;border:0;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.dshc-row__open:focus-visible,.dshc-file:focus-visible,.dshc-ref:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#6c8cff));outline-offset:-2px}
.dshc-path{flex:1;min-width:0;font-family:var(--dsw-font-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);font-size:11.5px;color:var(--dsw-alias-label-primary,#d7dae1);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.dshc-mini{padding:2px 8px;border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary,#9aa0ad);font:inherit;font-size:11px;cursor:pointer;flex:none}
.dshc-mini:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));color:var(--dsw-alias-label-primary,#f2f3f5)}
.dshc-mini--danger:hover{color:var(--dsw-alias-state-error-primary,#f07070);border-color:var(--dsw-alias-state-error-primary,#f07070);background:var(--dsw-alias-interactive-bg-hover-danger,rgba(240,112,112,.12))}
.dshc-note{flex:none;font-size:11.5px;color:var(--dsw-alias-state-warn-primary,#e0a44a)}
.dshc-bad{flex:none;font-size:11.5px;color:var(--dsw-alias-state-error-primary,#f07070)}
.dshc-ok{flex:none;font-size:11.5px;color:var(--dsw-alias-state-success-primary,#57c56f)}
.dshc-muted{flex:none;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#6f7683)}
.dshc-panel{display:flex;flex-direction:column;height:100%;min-height:0;color:var(--dsw-alias-label-primary,#f2f3f5);font-size:13px}
.dshc-panel__head{display:flex;align-items:center;gap:10px;padding:9px 12px;border-bottom:1px solid var(--dsw-alias-border-l2,#303239);flex:none}
.dshc-panel__title{font-size:13.5px;font-weight:600}
.dshc-badge{font-size:11px;font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace);color:var(--dsw-alias-label-secondary,#9aa0ad);border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:999px;padding:0 6px}
/* A dropdown that paints its own list. A native <select> popup is drawn by the
   OS, so the panel's colours never reach its items — on a dark panel the list
   came out white on white, and a disabled entry looked exactly like a usable
   one. These rules own the surface, the text and the disabled state. */
.dshc-dd{position:relative;display:inline-flex}
.dshc-dd__btn{display:inline-flex;align-items:center;gap:6px;max-width:230px;padding:4px 7px;font:inherit;font-size:12px;color:var(--dsw-alias-label-primary,#f2f3f5);background:var(--dsw-alias-fill-l1,rgba(127,127,127,.12));border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-sm,6px);cursor:pointer}
.dshc-dd__btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.22))}
.dshc-dd__btn:disabled{opacity:.5;cursor:default}
.dshc-dd__btn:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#6c8cff));outline-offset:1px}
.dshc-dd__label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* Nothing chosen yet reads weaker than a chosen value, so "回退到…" never looks
   like a current selection. */
.dshc-dd__label[data-placeholder="true"]{color:var(--dsw-alias-label-secondary,#9aa0ad)}
.dshc-dd__caret{flex:none;font-size:9px;color:var(--dsw-alias-label-secondary,#9aa0ad)}
.dshc-dd__menu{position:absolute;z-index:60;top:calc(100% + 4px);min-width:190px;max-width:320px;max-height:320px;overflow-y:auto;padding:4px;background:var(--dsw-alias-bg-layer-1,#1f2024);border:1px solid var(--dsw-alias-border-l2,#3a3d45);border-radius:var(--dsw-radius-sm,6px);box-shadow:0 10px 28px rgba(0,0,0,.5)}
/* Which edge the list hangs off: a control near the left of a row opens to the
   right, one parked at the end of a header opens to the left, so the list never
   spills outside the panel. */
.dshc-dd__menu[data-align="right"]{right:0}
.dshc-dd__menu[data-align="left"]{left:0}
.dshc-dd__item{display:block;width:100%;padding:5px 9px;border:0;border-radius:var(--dsw-radius-xs,4px);background:transparent;color:var(--dsw-alias-label-primary,#f2f3f5);font:inherit;font-size:12px;line-height:18px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.dshc-dd__item:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.26))}
.dshc-dd__item[data-active="true"]{color:var(--dsw-alias-state-business-primary,#6c8cff);font-weight:600}
.dshc-dd__item[data-disabled="true"]{color:var(--dsw-alias-label-tertiary,#6f7683);cursor:default;background:transparent}
.dshc-dd__item[data-disabled="true"]:hover{background:transparent}
.dshc-tools{display:flex;gap:6px;padding:7px 10px;border-bottom:1px solid var(--dsw-alias-border-l2,#303239);flex-wrap:wrap;flex:none;align-items:center}
.dshc-btn{background:var(--dsw-alias-fill-l1,rgba(127,127,127,.12));color:var(--dsw-alias-label-primary,#f2f3f5);border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-sm,6px);padding:4px 10px;font:inherit;font-size:12px;cursor:pointer}
.dshc-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.16))}
.dshc-btn--danger{color:var(--dsw-alias-state-error-primary,#f07070);border-color:var(--dsw-alias-state-error-primary,#f07070)}
.dshc-btn--danger:hover{background:var(--dsw-alias-interactive-bg-hover-danger,rgba(240,112,112,.12))}
/* Two mutually exclusive choices (the panel layout), drawn as one control. */
.dshc-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-sm,6px);overflow:hidden;flex:none}
.dshc-seg__opt{padding:4px 8px;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#9aa0ad);font:inherit;font-size:11.5px;cursor:pointer}
.dshc-seg__opt:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.dshc-seg__opt[aria-pressed="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.22));color:var(--dsw-alias-label-primary,#f2f3f5);font-weight:600}
/* Two panes, either side by side or stacked. The divider is a real element the
   user can drag, so a long path list and a wide diff can both be read without
   fighting one fixed 45/55 split. */
.dshc-body{flex:1;display:flex;min-height:0;min-width:0}
.dshc-body[data-layout="side"]{flex-direction:row}
.dshc-body[data-layout="stack"]{flex-direction:column}
.dshc-files{flex:0 0 auto;min-width:130px;min-height:60px;overflow:auto}
.dshc-splitter{flex:0 0 9px;position:relative;touch-action:none;background:transparent}
.dshc-body[data-layout="side"] .dshc-splitter{cursor:col-resize}
.dshc-body[data-layout="stack"] .dshc-splitter{cursor:row-resize}
/* The line itself is drawn by the divider, so the panes need no border of their own. */
.dshc-splitter::before{content:'';position:absolute;background:var(--dsw-alias-border-l2,#303239)}
.dshc-body[data-layout="side"] .dshc-splitter::before{top:0;bottom:0;left:50%;width:1px;margin-left:-.5px}
.dshc-body[data-layout="stack"] .dshc-splitter::before{left:0;right:0;top:50%;height:1px;margin-top:-.5px}
.dshc-splitter:hover::before,.dshc-splitter[data-dragging="true"]::before{background:var(--dsw-alias-state-business-primary,#6c8cff);width:2px;margin-left:-1px}
.dshc-body[data-layout="stack"] .dshc-splitter:hover::before,.dshc-body[data-layout="stack"] .dshc-splitter[data-dragging="true"]::before{width:auto;height:2px;margin-top:-1px}
.dshc-splitter:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#6c8cff));outline-offset:-2px}
.dshc-file{display:flex;align-items:center;gap:8px;width:100%;padding:7px 10px;cursor:pointer;border:0;border-left:2px solid transparent;background:transparent;color:inherit;font:inherit;text-align:left}
.dshc-file:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.dshc-file[data-selected="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));border-left-color:var(--dsw-alias-state-business-primary,#6c8cff)}
.dshc-file[data-handled="true"]{opacity:.55}
.dshc-file__path{flex:1;min-width:0;font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:left}
.dshc-file__stat{flex:none;display:flex;gap:6px;font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace);font-size:11px}
.dshc-file__status{flex:none;font-size:10.5px;line-height:16px;border-radius:var(--dsw-radius-xs,4px);padding:0 5px;border:1px solid currentColor;white-space:nowrap}
.dshc-file__status[data-status="accepted"]{color:var(--dsw-alias-state-success-primary,#63c08a)}
.dshc-file__status[data-status="rejected"]{color:var(--dsw-alias-state-error-primary,#f07070)}
.dshc-file__status[data-status="partial"]{color:var(--dsw-alias-state-warning-primary,#e0b062)}
.dshc-diff{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0}
.dshc-diff__head{display:flex;align-items:center;gap:8px;padding:7px 10px;border-bottom:1px solid var(--dsw-alias-border-l2,#303239);background:var(--dsw-alias-fill-l1,rgba(127,127,127,.1));font-size:11.5px;flex:none}
.dshc-diff__path{flex:1;min-width:0;font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshc-progress{flex:none;color:var(--dsw-alias-label-secondary,#9aa0ad);font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace);font-size:11px}
.dshc-diff__body{flex:1;overflow:auto;font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace);font-size:12px;line-height:22px}
.dshc-hunk{border-bottom:1px solid var(--dsw-alias-border-l2,#303239);scroll-margin-top:6px}
.dshc-hunk[data-active="true"]{box-shadow:inset 3px 0 0 var(--dsw-alias-state-business-primary,#6c8cff)}
.dshc-hunk[data-state="accept"]{opacity:.5}
.dshc-hunk[data-state="reject"]{opacity:.5}
.dshc-hunk__head{display:flex;align-items:center;gap:8px;padding:3px 10px;min-width:100%;width:max-content;box-sizing:border-box;background:var(--dsw-alias-fill-l1,rgba(127,127,127,.1));color:var(--dsw-alias-label-secondary,#9aa0ad);font-size:11px}
.dshc-hunk__range{font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace)}
.dshc-hunk__round{flex:none;font-size:10.5px;color:var(--dsw-alias-label-tertiary,#6f7683);border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-xs,4px);padding:0 5px;white-space:nowrap}
/* Line rendering follows the host's own diff: the row background marks the
   change, the gutter and the sign carry its colour, and the CODE TEXT keeps the
   primary label colour so it stays readable. */
.dshc-line{display:flex;white-space:pre;min-width:100%;width:max-content;box-sizing:border-box;color:var(--dsw-alias-label-primary,#f2f3f5)}
.dshc-line__no{width:46px;flex:none;text-align:right;padding-right:8px;color:var(--dsw-alias-label-tertiary,#6f7683);user-select:none}
.dshc-line__sign{width:14px;flex:none;text-align:center;user-select:none;color:var(--dsw-alias-label-tertiary,#6f7683)}
.dshc-line__txt{flex:1;padding-right:10px;color:inherit}
.dshc-line[data-kind="ctx"] .dshc-line__txt{color:var(--dsw-alias-label-secondary,#aab0bd)}
.dshc-line[data-kind="add"]{--dshc-gutter:var(--dsw-alias-file-diff-added-gutter,rgba(87,197,111,.18));--dshc-marker:var(--dsw-alias-file-diff-added-marker,#57c56f);background:var(--dsw-alias-file-diff-added-bg,rgba(87,197,111,.12))}
.dshc-line[data-kind="del"]{--dshc-gutter:var(--dsw-alias-file-diff-deleted-gutter,rgba(240,112,112,.18));--dshc-marker:var(--dsw-alias-file-diff-deleted-marker,#f07070);background:var(--dsw-alias-file-diff-deleted-bg,rgba(240,112,112,.12))}
.dshc-line[data-kind="add"] .dshc-line__no,.dshc-line[data-kind="del"] .dshc-line__no{background:var(--dshc-gutter);color:var(--dshc-marker);font-weight:600}
.dshc-line[data-kind="add"] .dshc-line__sign,.dshc-line[data-kind="del"] .dshc-line__sign{color:var(--dshc-marker);font-weight:700}
/* Code text keeps the add/remove hue but is lifted toward the primary label, so
   it separates from its own row tint by lightness instead of matching it. The
   mix resolves per theme: lighter on a dark surface, darker on a light one. */
.dshc-line[data-kind="add"] .dshc-line__txt,.dshc-line[data-kind="del"] .dshc-line__txt{color:color-mix(in srgb, var(--dshc-marker) 58%, var(--dsw-alias-label-primary,#f2f3f5))}
/* Stacked layout turns the list into a wrapped strip of tabs, the way an editor
   stacks its open files: the name sits next to its own numbers, and the pane only
   takes as many rows as there are files. */
.dshc-chips{display:flex;flex-wrap:wrap;align-content:flex-start;gap:6px;padding:8px}
.dshc-chips .dshc-more{margin:0}
.dshc-chip{display:inline-flex;align-items:center;gap:6px;max-width:280px;padding:3px 8px;border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-primary,#f2f3f5);font:inherit;font-size:11.5px;line-height:16px;cursor:pointer}
.dshc-chip:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
.dshc-chip[data-selected="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.18));border-color:var(--dsw-alias-state-business-primary,#6c8cff)}
.dshc-chip[data-handled="true"]{opacity:.55}
.dshc-chip__name{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace)}
.dshc-chip__stat{display:inline-flex;gap:5px;flex:none;font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace);font-size:10.5px}
.dshc-chip__dot{width:6px;height:6px;border-radius:50%;flex:none;background:currentColor}
.dshc-chip__dot[data-status="accepted"]{color:var(--dsw-alias-state-success-primary,#63c08a)}
.dshc-chip__dot[data-status="rejected"]{color:var(--dsw-alias-state-error-primary,#f07070)}
.dshc-chip__dot[data-status="partial"]{color:var(--dsw-alias-state-warning-primary,#e0b062)}
.dshc-more{margin:6px 10px 2px;padding:4px 8px;border:1px dashed var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-tertiary,#6f7683);font:inherit;font-size:11px;cursor:pointer;text-align:center}
.dshc-more:hover{color:var(--dsw-alias-label-secondary,#9aa0ad);border-color:var(--dsw-alias-border-l3,#3a3d45)}
.dshc-base{flex:none;padding:6px 10px;border-bottom:1px solid var(--dsw-alias-border-l2,#303239);color:var(--dsw-alias-label-tertiary,#6f7683);font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dshc-placeholder{padding:16px 14px;font-size:12px;color:var(--dsw-alias-label-secondary,#9aa0ad);line-height:1.6}
.dshc-error{padding:8px 12px;font-size:12px;color:var(--dsw-alias-state-error-primary,#f07070);border-bottom:1px solid var(--dsw-alias-border-l2,#303239);display:flex;gap:8px;align-items:center}
.dshc-chip{flex:none;font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace);font-size:10.5px;color:var(--dsw-alias-label-secondary,#9aa0ad);border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-xs,4px);padding:0 4px}
.dshc-fold{display:flex;align-items:center;gap:8px;min-width:100%;width:max-content;box-sizing:border-box;padding:3px 10px;border:0;border-top:1px solid var(--dsw-alias-border-l2,#303239);border-bottom:1px solid var(--dsw-alias-border-l2,#303239);background:var(--dsw-alias-fill-l2,rgba(127,127,127,.08));color:var(--dsw-alias-label-tertiary,#6f7683);font:inherit;font-size:10.5px;cursor:pointer;text-align:left}
.dshc-fold:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.16));color:var(--dsw-alias-label-secondary,#9aa0ad)}
.dshc-fold__sign{font-family:var(--dsw-font-mono,ui-monospace,Menlo,Consolas,monospace)}

.dshc-cfg{display:flex;align-items:flex-start;gap:16px;padding:14px;border:1px solid var(--dsw-alias-border-l2,#303239);border-radius:var(--dsw-radius-md,10px);background:var(--dsw-alias-fill-l1,rgba(127,127,127,.06));color:var(--dsw-alias-label-primary,#f2f3f5);font-size:13px}
.dshc-cfg__main{min-width:0;flex:1}
.dshc-cfg__title{font-size:13px;font-weight:600}
.dshc-cfg__desc{margin-top:4px;font-size:12px;color:var(--dsw-alias-label-secondary,#9aa0ad);line-height:1.55}
.dshc-cfg__note{margin-top:8px;font-size:11.5px;color:var(--dsw-alias-label-tertiary,#6f7683);line-height:1.5}
.dshc-cfg__ctrl{display:flex;align-items:center;gap:8px;flex:none;padding-top:2px}
.dshc-switch{position:relative;width:40px;height:22px;flex:none;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,#303239);background:var(--dsw-alias-fill-l2,rgba(127,127,127,.22));cursor:pointer;padding:0;transition:background .18s ease,border-color .18s ease}
.dshc-switch::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--dsw-alias-label-secondary,#b9bec9);transition:transform .18s ease,background .18s ease}
.dshc-switch[aria-checked="true"]{background:var(--dsw-alias-state-business-primary,#4c6ef5);border-color:var(--dsw-alias-state-business-primary,#4c6ef5)}
.dshc-switch[aria-checked="true"]::after{transform:translateX(18px);background:var(--dsw-alias-label-on-color,#fff)}
.dshc-switch:focus-visible{outline:2px solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#6c8cff));outline-offset:2px}
.dshc-switch:disabled{opacity:.6;cursor:default}
`

    function Styles() {
      return h('style', { 'data-dsh-changes': 'styles' }, CSS)
    }

    /**
     * A thrown render would blank the whole slot entry, so each surface is
     * wrapped and degrades to a one-line notice instead.
     */
    class Boundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { message: '' }
      }

      static getDerivedStateFromError(error) {
        return { message: error instanceof Error ? error.message : String(error) }
      }

      componentDidCatch(error) {
        try {
          // The page's console is the only channel available to a client
          // module; never let diagnostics escalate.
          console.error('[dsh-changes]', error)
        } catch {
          // ignore
        }
      }

      render() {
        if (this.state.message === '') return this.props.children
        return h(
          'div',
          { className: this.props.className ?? 'dshc-placeholder', role: 'alert' },
          `${this.props.label ?? '变更'}`, '：', this.state.message,
        )
      }
    }

    // -------------------------------------------------------------- components

    function listIcon() {
      return h(
        'svg',
        { width: 13, height: 13, viewBox: '0 0 16 16', 'aria-hidden': true },
        h('path', {
          d: 'M5.2 4h8.3M5.2 8h8.3M5.2 12h8.3',
          stroke: 'currentColor',
          strokeWidth: 1.4,
          strokeLinecap: 'round',
          fill: 'none',
        }),
        h('circle', { cx: 2.6, cy: 4, r: 0.9, fill: 'currentColor' }),
        h('circle', { cx: 2.6, cy: 8, r: 0.9, fill: 'currentColor' }),
        h('circle', { cx: 2.6, cy: 12, r: 0.9, fill: 'currentColor' }),
      )
    }

    function formatStat(value) {
      const number = Number.isFinite(value) ? value : 0
      return number
    }

    /** The four review states, as the Host reports them. */
    const STATUS_LABEL = {
      pending: 'panel.statusPending',
      accepted: 'panel.statusAccepted',
      rejected: 'panel.statusRejected',
      partial: 'panel.statusPartial',
    }

    /**
     * A dropdown that renders its own list.
     *
     * A native `<select>` popup is painted by the OS, so the theme cannot reach
     * its items: on a dark panel the list came out light-on-light, and a disabled
     * entry looked the same as a usable one. Painting the list here makes the
     * surface, the text and the disabled state ours to control.
     *
     * @param options - `{ value, label, disabled?, hint? }`, in display order.
     */
    function Dropdown(props) {
      const { label, value, options, onChange, title, disabled, align } = props
      const [open, setOpen] = useState(false)
      const box = useRef(null)

      useEffect(() => {
        if (!open) return undefined
        const onPointer = (event) => {
          const node = box.current
          if (node !== null && node !== undefined && node.contains(event.target) !== true) setOpen(false)
        }
        const onKey = (event) => {
          if (event.key === 'Escape') setOpen(false)
        }
        document.addEventListener('mousedown', onPointer)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('mousedown', onPointer)
          document.removeEventListener('keydown', onKey)
        }
      }, [open])

      const current = options.find((option) => option.value === value)
      return h(
        'div',
        { className: 'dshc-dd', ref: box },
        h(
          'button',
          {
            type: 'button',
            className: 'dshc-dd__btn',
            'aria-label': label,
            'aria-haspopup': 'listbox',
            'aria-expanded': open,
            title,
            disabled: disabled === true,
            onClick: () => setOpen((wasOpen) => !wasOpen),
          },
          h('span', {
            className: 'dshc-dd__label',
            'data-placeholder': current === undefined || current.value === '' ? 'true' : 'false',
          }, current === undefined ? label : current.label),
          h('span', { className: 'dshc-dd__caret', 'aria-hidden': 'true' }, '▾'),
        ),
        open === true
          ? h(
            'div',
            { className: 'dshc-dd__menu', role: 'listbox', 'aria-label': label, 'data-align': align === 'left' ? 'left' : 'right' },
            options.map((option) => h(
              'button',
              {
                key: option.value,
                type: 'button',
                role: 'option',
                className: 'dshc-dd__item',
                'aria-selected': option.value === value,
                'data-active': option.value === value,
                'data-disabled': option.disabled === true,
                title: option.hint,
                onClick: () => {
                  if (option.disabled === true) return
                  setOpen(false)
                  onChange(option.value)
                },
              },
              option.label,
            )),
          )
          : null,
      )
    }

    function shorten(path) {
      const parts = path.split(/[\\/]/)
      return parts.length <= 3 ? path : `…/${parts.slice(-2).join('/')}`
    }

    /**
     * The last segment of a path.
     *
     * A review row answers "which file", not "where it lives": the full path is
     * long enough to truncate every row to the same useless prefix, so the row
     * shows the file name and the path rides in its tooltip.
     */
    function baseName(path) {
      const parts = String(path).split(/[\\/]/)
      const last = parts[parts.length - 1]
      return last === undefined || last === '' ? String(path) : last
    }

    /** Where the panel remembers its layout, so it survives a page reload. */
    const VIEW_KEY = 'dsh-changes:view'

    const readView = () => {
      try {
        const raw = globalThis.localStorage?.getItem(VIEW_KEY)
        if (raw === undefined || raw === null || raw === '') return {}
        const parsed = JSON.parse(raw)
        return parsed !== null && typeof parsed === 'object' ? parsed : {}
      } catch {
        return {}
      }
    }

    const writeView = (patch) => {
      try {
        globalThis.localStorage?.setItem(VIEW_KEY, JSON.stringify({ ...readView(), ...patch }))
      } catch {
        // Storage can be unavailable (private mode, sandbox); the layout then
        // simply resets on reload instead of breaking the panel.
      }
    }

    /** The composer-adjacent review bar: the plugin's only change hint. */
    function ChangesBar(props) {
      const sessionId = props.sessionId
      const [open, setOpen] = useState(false)
      const [busy, setBusy] = useState('')
      const [notice, setNotice] = useState(undefined)
      const [nonce, setNonce] = useState(0)
      useStore(localeStore)

      const live = useLive(true, sessionId, 'state', null, 1500, nonce)
      const data = live.data
      // Files, not batches: a path appears once and stays pending while any of
      // its rounds is unconfirmed.
      const pending = data?.ok === true ? data.pending : 0

      const flash = useCallback((text, bad) => {
        setNotice({ text, bad })
      }, [])

      useEffect(() => {
        if (notice === undefined) return undefined
        const timer = setTimeout(() => setNotice(undefined), 2400)
        return () => clearTimeout(timer)
      }, [notice])

      const run = useCallback(async (label, payload) => {
        setBusy(label)
        try {
          const result = await sendAction({ sessionId, ...payload })
          if (result?.ok !== true) flash(result?.error ?? '操作失败', true)
          return result
        } catch (error) {
          flash(error instanceof Error ? error.message : String(error), true)
          return { ok: false }
        } finally {
          setBusy('')
          setNonce((value) => value + 1)
        }
      }, [sessionId, flash])

      // A broken data path is still a change hint: say so inline instead of
      // going quiet while changes sit unreviewed.
      if (data === undefined && live.error === '') return null
      if (data === undefined || data.ok === false) {
        const failure = live.error !== ''
          ? live.error
          : data?.code === 'no-recorder' ? t('bar.broken') : data?.error ?? t('bar.failed')
        return h(
          'div',
          { className: 'dshc-dock' },
          h(Styles),
          h(
            'div',
            { className: 'dshc-bar', role: 'alert' },
            h('span', { className: 'dshc-bad' }, failure),
            h('span', { className: 'dshc-spacer' }),
            h('button', {
              type: 'button',
              className: 'dshc-mini',
              onClick: () => setNonce((value) => value + 1),
            }, t('bar.retry')),
          ),
        )
      }
      // Nothing left to review: the bar retreats — unless a result is still
      // being reported, which must not be swallowed by its own disappearance.
      if (pending === 0 && notice === undefined) return null

      const totals = data?.totals ?? { added: 0, deleted: 0 }
      const rows = (data?.files ?? []).filter((file) => !file.handled)

      if (pending === 0) {
        return h(
          'div',
          { className: 'dshc-dock' },
          h(Styles),
          h(
            'div',
            { className: 'dshc-bar' },
            h('span', { className: 'dshc-bar__icon', 'aria-hidden': true }, listIcon()),
            h('span', { className: 'dshc-muted' }, t('bar.empty')),
            h('span', { className: 'dshc-spacer' }),
            h('span', { className: notice.bad ? 'dshc-bad' : 'dshc-ok' }, notice.text),
          ),
        )
      }

      const reportDrop = (result) => {
        if (result?.ok === true) {
          const skipped = result.skipped?.length ?? 0
          const gone = result.missing?.length ?? 0
          // A file that is no longer on disk could not be written back; say so
          // instead of reporting a clean "everything reverted".
          if (gone > 0) flash(t('bar.droppedMissing', { handled: result.handled ?? 0, missing: gone }), true)
          else if (skipped > 0) flash(t('bar.droppedSome', { handled: result.handled ?? 0, skipped }), true)
          else flash(t('bar.droppedAll'), false)
          return
        }
        flash(result?.failures?.[0] ?? result?.error ?? t('bar.failed'), true)
      }

      return h(
        'div',
        { className: 'dshc-dock' },
        h(Styles),
        // The dock sits above the composer and grows upward, so anything rendered
        // after the bar pushes the bar up — and the toggle under the pointer jumps
        // away as the list opens, forcing a mouse hunt to close it again. The
        // lists therefore come first: the bar stays pinned to the composer and
        // expanding only grows the list upward.
        live.error !== '' && data !== undefined
          ? h(
            'div',
            { className: 'dshc-list' },
            h(
              'div',
              { className: 'dshc-row' },
              h('span', { className: 'dshc-bad' }, live.error),
              h('span', { className: 'dshc-spacer' }),
              h('button', {
                type: 'button',
                className: 'dshc-mini',
                onClick: () => setNonce((value) => value + 1),
              }, t('bar.retry')),
            ),
          )
          : null,
        open
          ? h(
            'div',
            { className: 'dshc-list' },
            rows.map((file) => h(
              'div',
              { key: file.path, className: 'dshc-row' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'dshc-row__open',
                  title: file.display,
                  onClick: () => runtime.openPanel(file.path),
                },
                h('span', { className: 'dshc-path', title: file.display }, baseName(file.display)),
                h(
                  'span',
                  { className: 'dshc-stats' },
                  h('span', { className: 'dshc-plus' }, `+${formatStat(file.added)}`),
                  h('span', { className: 'dshc-minus' }, `−${formatStat(file.deleted)}`),
                ),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dshc-mini',
                  disabled: busy !== '',
                  onClick: async () => {
                    const result = await run(file.path, { op: 'acceptFile', path: file.path })
                    if (result?.ok === true) flash(t('bar.keepOne', { name: shorten(file.display) }), false)
                  },
                },
                t('bar.keep'),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dshc-mini dshc-mini--danger',
                  disabled: busy !== '' || file.binary === true || file.oversized === true,
                  title: file.binary === true
                    ? t('bar.binaryOnly')
                    : file.oversized === true ? t('bar.oversizedOnly') : '',
                  onClick: async () => {
                    const result = await run(file.path, { op: 'revertFile', path: file.path })
                    if (result?.ok === true) flash(t('bar.dropOne', { name: shorten(file.display) }), false)
                    else flash(result?.error ?? t('bar.failed'), true)
                  },
                },
                t('bar.drop'),
              ),
            )),
          )
          : null,
        h(
          'div',
          { className: 'dshc-bar' },
          h(
            'button',
            {
              type: 'button',
              className: 'dshc-bar__icon',
              title: open ? t('bar.collapse') : t('bar.expand'),
              'aria-expanded': open,
              onClick: () => setOpen((value) => !value),
            },
            listIcon(),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dshc-bar__label',
              onClick: () => setOpen((value) => !value),
            },
            h('span', { className: 'dshc-bar__count', role: 'status', 'aria-live': 'polite' },
              t('bar.pending', { count: pending })),
            
            h('span', { className: 'dshc-chev', 'aria-hidden': true }, open ? '▴' : '▾'),
          ),
          h(
            'span',
            { className: 'dshc-stats' },
            h('span', { className: 'dshc-plus' }, `+${formatStat(totals.added)}`),
            h('span', { className: 'dshc-minus' }, `−${formatStat(totals.deleted)}`),
          ),
          h('span', { className: 'dshc-spacer' }),
          notice !== undefined
            ? h('span', { className: notice.bad ? 'dshc-bad' : 'dshc-ok' }, notice.text)
            : null,
          h(
            'button',
            {
              type: 'button',
              className: 'dshc-act',
              disabled: busy !== '',
              onClick: async () => {
                if (!window.confirm(t('bar.confirmAll', { count: pending }))) return
                reportDrop(await run('all', { op: 'rejectAll' }))
              },
            },
            t('bar.dropAll'),
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dshc-act dshc-act--primary',
              disabled: busy !== '',
              onClick: async () => {
                const result = await run('all', { op: 'acceptAll' })
                if (result?.ok === true) flash(t('bar.keptAll'), false)
                else flash(result?.failures?.[0] ?? result?.error ?? t('bar.failed'), true)
              },
            },
            t('bar.keepAll'),
          ),
        ),
      )
    }

    /**
     * One row per diff line, with a single line number.
     *
     * A unified diff needs one column, not two: an added line shows its number on
     * the new side, a removed line on the old side, and the `+`/`-` sign says
     * which. Context lines show the new-side number.
     */
    function hunkRows(hunk) {
      const rows = []
      let oldNo = hunk.oldStart
      let newNo = hunk.newStart
      for (const line of hunk.lines ?? []) {
        const prefix = line.slice(0, 1)
        const text = line.slice(1)
        if (prefix === '+') rows.push({ kind: 'add', text, sign: '+', no: newNo++ })
        else if (prefix === '-') rows.push({ kind: 'del', text, sign: '-', no: oldNo++ })
        else {
          oldNo += 1
          rows.push({ kind: 'ctx', text, sign: ' ', no: newNo++ })
        }
      }
      return rows
    }

    function HunkView(props) {
      const { hunk, state, active, round, originTurn, coarse } = props
      const ref = useRef(null)
      useEffect(() => {
        if (active && ref.current) ref.current.scrollIntoView({ block: 'nearest' })
      }, [active])
      const rows = hunkRows(hunk)
      // The round annotation rides in the hunk header, after the range: it reads
      // as a note on that hunk rather than a divider between sections, it cannot
      // overlap anything while scrolling, and it never touches a code line.
      const range = `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`
      return h(
        'div',
        {
          ref,
          className: 'dshc-hunk',
          'data-active': active,
          'data-state': state ?? undefined,
        },
        h(
          'div',
          { className: 'dshc-hunk__head' },
          h('span', { className: 'dshc-hunk__range' }, range),
          round === undefined
            ? null
            : h('span', {
              className: 'dshc-hunk__round',
              title: t('panel.roundHint', { count: round, turn: originTurn ?? '?' }),
            }, t('panel.roundShort', { count: round })),
          coarse === true ? h('span', { className: 'dshc-hunk__round' }, t('panel.coarseTag')) : null,
        ),
        rows.map((row, index) => h(
          'div',
          { key: index, className: 'dshc-line', 'data-kind': row.kind },
          h('span', { className: 'dshc-line__no' }, String(row.no)),
          // The sign carries the add/remove colour; the code text stays at the
          // primary label colour so it remains readable, which is how the host's
          // own diff renders lines.
          h('span', { className: 'dshc-line__sign' }, row.sign),
          h('span', { className: 'dshc-line__txt' }, row.text),
        )),
      )
    }

    /** The right sidebar page: per-file hunks, baseline switching, whole-area rollback. */
    function ChangesPanel(props) {
      const sessionId = props.sessionId
      const [nonce, setNonce] = useState(0)
      // A selection is one file of one batch: the same path can appear in
      // several batches, and each keeps its own decision.
      const [selected, setSelected] = useState({ path: '', seq: undefined })
      const [baseline, setBaseline] = useState('snapshot')
      const [ref, setRef] = useState('')
      const [busy, setBusy] = useState('')
      const [notice, setNotice] = useState(undefined)
      const [error, setError] = useState('')
      // Declared with the other state: the selection effect below reads it while
      // rendering (its dependency array is evaluated on every render), so it must
      // not be declared after that effect.
      const [showHandled, setShowHandled] = useState(false)
      const [checkpointSeq, setCheckpointSeq] = useState('')
      // Two panes either side by side or stacked, with a divider the user drags.
      // The choice is remembered per browser: it is a reading preference, not
      // Session state, so it never travels to the Host. Each layout keeps its own
      // split: a stacked list of chips needs far less room than a column of rows.
      const [layout, setLayout] = useState(() => readView().layout === 'stack' ? 'stack' : 'side')
      const [splits, setSplits] = useState(() => {
        const stored = readView()
        const clamp = (value, fallback) => {
          const number = Number(value)
          return Number.isFinite(number) && number >= 15 && number <= 85 ? number : fallback
        }
        return { side: clamp(stored.splitSide, 45), stack: clamp(stored.splitStack, 30) }
      })
      const split = layout === 'side' ? splits.side : splits.stack
      const bodyRef = useRef(null)
      const splitsRef = useRef(splits)
      splitsRef.current = splits
      const dragRef = useRef(undefined)
      const [dragging, setDragging] = useState(false)
      const focus = useStore(focusStore)
      useStore(localeStore)

      const live = useLive(true, sessionId, 'state', null, 2000, nonce)
      const data = live.data

      // A click in the bar names the file this page should show.
      useEffect(() => {
        if (focus.path !== '') setSelected({ path: focus.path, seq: undefined })
      }, [focus.rev])

      const vcs = data?.vcs ?? { kind: null, reason: '' }
      const vcsKind = vcs.kind === 'git' || vcs.kind === 'svn' ? vcs.kind : null
      const vcsMode = baseline !== 'snapshot' && vcsKind !== null

      // The list is always this session's own work. A Git / SVN baseline only
      // changes what those files are compared against: the repository holds other
      // sessions' edits too, so listing it would review somebody else's changes.
      const snapshotFiles = data?.ok === true ? data.files ?? [] : []
      const files = snapshotFiles
      // Split once, up front: the list, the counts and the "nothing pending"
      // branch all read the same two arrays.
      const pendingFiles = files.filter((file) => !file.handled)
      const handledFiles = files.filter((file) => file.handled === true)
      const vcsInfoLive = useLive(vcsMode, sessionId, 'vcs-info', { kind: vcsKind ?? '' }, 60000, nonce)
      // The steps this session's work arrived in: a plan lands in stages, so a
      // wrong later stage has to be unwound back to an earlier one.
      const checkpointsLive = useLive(true, sessionId, 'checkpoints', null, 5000, nonce)
      const checkpoints = checkpointsLive.data?.ok === true ? checkpointsLive.data.checkpoints ?? [] : []

      useEffect(() => {
        // Only rows that are actually on screen may be selected; when nothing is
        // pending the panel shows its "nothing to review" state instead of a diff.
        const visible = showHandled ? files : files.filter((file) => !file.handled)
        if (selected.path !== '' && visible.some((file) => file.path === selected.path)) return
        const first = visible.find((file) => !file.handled) ?? visible[0]
        setSelected({ path: first?.path ?? '', seq: undefined })
      }, [files.length, data?.ok, baseline, showHandled])

      // One continuous diff of the whole file, annotated per hunk by the round
      // that first introduced it.
      const diffLive = useLive(
        baseline === 'snapshot' && selected.path !== '',
        sessionId,
        'diff',
        { path: selected.path },
        2500,
        nonce,
      )
      const diff = diffLive.data
      // A Git / SVN baseline compares the working copy against the repository
      // instead of the turn snapshot. It keeps the same two-column layout: the
      // file list and one file's diff — only the comparison base changes.
      const vcsDiffLive = useLive(
        vcsMode && selected.path !== '',
        sessionId,
        'vcs-diff',
        { kind: vcsKind ?? '', path: selected.path },
        15000,
        nonce,
      )
      const refsLive = useLive(vcsMode, sessionId, 'refs', { kind: vcsKind ?? '' }, 60000, nonce)
      const refFilesLive = useLive(false, sessionId, 'ref-files', { kind: vcsKind ?? '', ref }, 60000, nonce)

      // The baseline decides which diff the panel shows.
      const vcsDiff = vcsDiffLive.data
      const shown = vcsMode
        ? (vcsDiff?.ok === true
          ? {
            ok: true,
            kind: vcsDiff.diffKind,
            hunks: vcsDiff.hunks ?? [],
            display: vcsDiff.display ?? selected.path,
            states: {},
            cursor: undefined,
            progress: { decided: 0, total: (vcsDiff.hunks ?? []).length },
          }
          : vcsDiff)
        : diff

      const hunks = useMemo(
        () => (shown?.ok === true && shown.kind === 'text' ? shown.hunks ?? [] : []),
        [shown],
      )
      const current = vcsMode ? undefined : (shown?.ok === true ? shown.cursor : undefined)
      const progress = shown?.ok === true ? shown.progress ?? { decided: 0, total: 0 } : { decided: 0, total: 0 }

      // Fold state per untouched region: keyed by position so expanding one does
      // not disturb the others. Collapsed by default, like an SVN diff.
      const [expanded, setExpanded] = useState({})
      // The file text is needed for every fold — its line count decides how many
      // lines each untouched region hides, and expanding renders the real lines.
      const fileText = useLive(
        selected.path !== '',
        sessionId,
        'file',
        { path: selected.path },
        60000,
        nonce,
      )
      const fileLines = useMemo(() => {
        const text = fileText.data?.ok === true ? fileText.data.text : undefined
        return text === undefined ? [] : text.split('\n')
      }, [fileText.data])

      const flash = useCallback((text, bad) => {
        setNotice({ text, bad })
      }, [])

      useEffect(() => {
        if (notice === undefined) return undefined
        const timer = setTimeout(() => setNotice(undefined), 2600)
        return () => clearTimeout(timer)
      }, [notice])

      const run = useCallback(async (payload) => {
        setBusy(payload.op)
        setError('')
        try {
          const result = await sendAction({ sessionId, ...payload })
          if (result?.ok !== true) setError(result?.error ?? t('panel.failed'))
          return result
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : String(caught))
          return { ok: false }
        } finally {
          setBusy('')
          setNonce((value) => value + 1)
        }
      }, [sessionId])

      /** Switch between side-by-side and stacked, and remember the choice. */
      const chooseLayout = useCallback((next) => {
        setLayout(next)
        writeView({ layout: next })
      }, [])

      // Dragging the divider. Pointer capture keeps the gesture on the divider
      // even when the pointer outruns it, which is what makes the drag feel solid
      // instead of snapping back the moment the cursor leaves a 9px strip.
      const beginDrag = useCallback((event) => {
        const body = bodyRef.current
        if (body === null || body === undefined) return
        dragRef.current = { rect: body.getBoundingClientRect(), side: layout === 'side' }
        setDragging(true)
        event.preventDefault()
        event.currentTarget.setPointerCapture?.(event.pointerId)
      }, [layout])

      const moveDrag = useCallback((event) => {
        const drag = dragRef.current
        if (drag === undefined) return
        const ratio = drag.side
          ? (event.clientX - drag.rect.left) / drag.rect.width
          : (event.clientY - drag.rect.top) / drag.rect.height
        // 15–85%: either pane stays usable, and the divider cannot be lost.
        const clamped = Math.min(0.85, Math.max(0.15, ratio))
        const percent = Math.round(clamped * 100)
        setSplits((current) => (current[drag.side ? 'side' : 'stack'] === percent
          ? current
          : { ...current, [drag.side ? 'side' : 'stack']: percent }))
        event.preventDefault()
      }, [])

      const endDrag = useCallback((event) => {
        if (dragRef.current === undefined) return
        dragRef.current = undefined
        setDragging(false)
        event.currentTarget.releasePointerCapture?.(event.pointerId)
        // Written once, on release: a synchronous localStorage write per pointer
        // move would cost frames for no benefit.
        writeView({ splitSide: splitsRef.current.side, splitStack: splitsRef.current.stack })
      }, [])

      /** Arrow-key resizing on the divider, with the same bookkeeping as a drag. */
      const nudgeSplit = useCallback((delta) => {
        const key = layout === 'side' ? 'side' : 'stack'
        const next = Math.min(85, Math.max(15, splitsRef.current[key] + delta))
        setSplits((current) => ({ ...current, [key]: next }))
        writeView({
          splitSide: key === 'side' ? next : splitsRef.current.side,
          splitStack: key === 'stack' ? next : splitsRef.current.stack,
        })
      }, [layout])

      // -------------------------------------------------------------- render

      if (data === undefined) {
        return h('div', { className: 'dshc-panel' }, h(Styles), h('div', { className: 'dshc-placeholder' }, t('panel.loading')))
      }

      if (data.ok === false) {
        return h(
          'div',
          { className: 'dshc-panel' },
          h(Styles),
          h('div', { className: 'dshc-panel__head' }, h('span', { className: 'dshc-panel__title' }, t('tab.title'))),
          h('div', { className: 'dshc-error' }, data.code === 'no-recorder' ? t('err.no-recorder') : data.error ?? t('panel.loadFailed')),
          h(
            'div',
            { className: 'dshc-placeholder' },
            h('button', {
              type: 'button',
              className: 'dshc-btn',
              onClick: () => setNonce((value) => value + 1),
            }, t('panel.reload')),
          ),
        )
      }

      // The badge counts pending files; the batch count tells how many review
      // rounds those files came from.
      const pendingCount = files.filter((file) => !file.handled).length
      const head = h(
        'div',
        { className: 'dshc-panel__head' },
        h('span', { className: 'dshc-panel__title' }, t('tab.title')),
        h('span', { className: 'dshc-badge' }, String(pendingCount)),
        
        data.restored === true ? h('span', { className: 'dshc-muted' }, t('panel.restoredBadge')) : null,
        h('span', { className: 'dshc-spacer' }),
        // Side by side or stacked: a reading preference, so it sits with the other
        // view controls (the baseline) rather than among the review actions.
        h(
          'div',
          { className: 'dshc-seg', role: 'group', 'aria-label': t('panel.layoutLabel') },
          h('button', {
            type: 'button',
            className: 'dshc-seg__opt',
            'aria-pressed': layout === 'side',
            title: t('panel.layoutSideHint'),
            onClick: () => chooseLayout('side'),
          }, t('panel.layoutSide')),
          h('button', {
            type: 'button',
            className: 'dshc-seg__opt',
            'aria-pressed': layout === 'stack',
            title: t('panel.layoutStackHint'),
            onClick: () => chooseLayout('stack'),
          }, t('panel.layoutStack')),
        ),
        h(Dropdown, {
          label: t('panel.baselineLabel'),
          value: baseline,
          options: [
            { value: 'snapshot', label: t('panel.baseline', { name: t('base.snapshot') }) },
            {
              value: 'git',
              label: t('panel.baseline', { name: t('base.git') }),
              disabled: vcsKind !== 'git',
              hint: vcsKind === 'git' ? undefined : (vcs.reason ?? t('panel.vcsMissing')),
            },
            {
              value: 'svn',
              label: t('panel.baseline', { name: t('base.svn') }),
              disabled: vcsKind !== 'svn',
              hint: vcsKind === 'svn' ? undefined : (vcs.reason ?? t('panel.vcsMissing')),
            },
          ],
          onChange: (next) => {
            setBaseline(next)
            setRef('')
          },
        }),
      )

      const vcsRefs = refsLive.data?.ok === true ? refsLive.data.refs ?? [] : []
      const selectedRefFiles = refFilesLive.data?.ok === true ? refFilesLive.data.files ?? [] : []

      const reportDrop = (result) => {
        if (result?.ok === true) {
          const skipped = result.skipped?.length ?? 0
          const gone = result.missing?.length ?? 0
          // A file that is no longer on disk could not be written back; say so
          // instead of reporting a clean "everything reverted".
          if (gone > 0) flash(t('bar.droppedMissing', { handled: result.handled ?? 0, missing: gone }), true)
          else if (skipped > 0) flash(t('bar.droppedSome', { handled: result.handled ?? 0, skipped }), true)
          else flash(t('bar.droppedAll'), false)
          return
        }
        flash(result?.failures?.[0] ?? result?.error ?? t('panel.failed'), true)
      }

      const tools = h(
        'div',
        { className: 'dshc-tools' },
        // Nothing pending means nothing to accept or reject: the bar is already
        // hidden at that point, so these actions follow the same rule.
        pendingCount === 0 || vcsMode
          ? null
          : h('button', {
            type: 'button',
            className: 'dshc-btn',
            disabled: busy !== '' || vcsMode,
            title: vcsMode ? t('panel.vcsReadOnly') : '',
            onClick: async () => {
              const result = await run({ op: 'acceptAll' })
              if (result?.ok === true) flash(t('bar.keptAll'), false)
              else flash(result?.failures?.[0] ?? result?.error ?? t('panel.failed'), true)
            },
          }, t('panel.acceptAll')),
        pendingCount === 0 || vcsMode
          ? null
          : h('button', {
            type: 'button',
            className: 'dshc-btn',
            disabled: busy !== '' || vcsMode,
            title: vcsMode ? t('panel.vcsReadOnly') : '',
            onClick: async () => {
              if (!window.confirm(t('bar.confirmAll', { count: pendingCount }))) return
              reportDrop(await run({ op: 'rejectAll' }))
            },
          }, t('panel.rejectAll')),
        // The version point to roll back to. It lives here, beside the action it
        // serves, so picking a base never replaces the whole panel.
        vcsMode
          ? h(Dropdown, {
            label: t('panel.pickRefFirst'),
            title: t('panel.rollbackHint'),
            align: 'left',
            value: ref,
            options: [
              { value: '', label: t('panel.refPick') },
              ...vcsRefs.slice(0, 50).map((item) => ({
                value: item.id,
                label: item.label === '' ? item.id : `${item.id} ${item.label}`.slice(0, 80),
              })),
            ],
            onChange: (next) => setRef(next),
          })
          : null,
        // Stepping back to an earlier stage of the same work: the later stages'
        // hunks are unwound so the files return to that earlier state.
        checkpoints.length <= 1
          ? null
          : h(Dropdown, {
            label: t('panel.checkpointLabel'),
            title: t('panel.checkpointHint'),
            align: 'left',
            value: checkpointSeq,
            options: [
              { value: '', label: t('panel.checkpointPick') },
              ...[...checkpoints].reverse().map((item) => ({
                value: String(item.seq),
                label: t('panel.checkpointItem', { turn: item.turn ?? '?', files: item.files }),
                hint: t('panel.checkpointItemHint', { turn: item.turn ?? '?' }),
              })),
            ],
            onChange: (next) => setCheckpointSeq(next),
          }),
        checkpoints.length <= 1
          ? null
          : h('button', {
            type: 'button',
            className: 'dshc-btn',
            disabled: busy !== '' || checkpointSeq === '',
            onClick: async () => {
              const chosen = checkpoints.find((item) => String(item.seq) === checkpointSeq)
              if (chosen === undefined) return
              // Ask the Host what this would actually do before asking the user to
              // accept it: the numbers in the dialog are the real ones.
              const preview = await run({ op: 'rewindPreview', seq: chosen.seq })
              if (preview?.ok !== true) {
                flash(preview?.failures?.[0] ?? preview?.error ?? t('panel.failed'), true)
                return
              }
              const statuses = preview.statuses ?? {}
              const confirmed = window.confirm(t('panel.checkpointConfirm', {
                turn: chosen.turn ?? '?',
                pending: statuses.pending ?? 0,
                accepted: statuses.accepted ?? 0,
                rejected: statuses.rejected ?? 0,
                partial: statuses.partial ?? 0,
                removed: (preview.remove ?? []).length,
                rewritten: (preview.rewritten ?? []).length,
              }))
              if (!confirmed) return
              const result = await run({ op: 'rewind', seq: chosen.seq })
              if (result?.ok === true) {
                flash(t('panel.checkpointDone', {
                  turn: chosen.turn ?? '?',
                  pending: result.statuses?.pending ?? 0,
                }), false)
                setSelected({ path: '', seq: undefined })
                setCheckpointSeq('')
              } else {
                flash(result?.failures?.[0] ?? result?.error ?? t('panel.failed'), true)
              }
            },
          }, t('panel.checkpointGo')),
        h('button', {
          type: 'button',
          className: 'dshc-btn dshc-btn--danger',
          disabled: busy !== '' || baseline === 'snapshot' || ref === '',
          onClick: async () => {
            if (!window.confirm(t('panel.rollbackConfirm', { ref }))) return
            const result = await run({ op: 'rollback', kind: baseline, ref })
            if (result?.ok === true) {
              flash(t('panel.rolledBack', { ref }), false)
              setSelected({ path: '', seq: undefined })
              setRef('')
            }
          },
        }, t('panel.rollback')),
        notice !== undefined ? h('span', { className: notice.bad ? 'dshc-bad' : 'dshc-ok' }, notice.text) : null,
        // A missing repository is the reason the VCS baselines are disabled.
        vcsKind === null && vcs.reason
          ? h('span', { className: 'dshc-muted' }, vcs.reason)
          : null,
      )


      // Naming the base turns "暂无改动" from a dead end into something the reader
      // can check: which working copy, which revision, which comparison.
      const baseLine = (() => {
        if (!vcsMode) return undefined
        const info = vcsInfoLive.data?.info
        const loading = vcsInfoLive.loading && vcsInfoLive.data === undefined
        const error = vcsInfoLive.data?.ok === false ? vcsInfoLive.data.error : undefined
        if (error !== undefined) return error
        if (loading) return t('panel.loading')
        if (info === undefined) return t('panel.vcsBase', { base: vcsKind === null ? '' : vcsKind.toUpperCase() })
        if (vcsKind === 'svn') {
          return t('panel.vcsBaseSvn', {
            url: info.url ?? '?',
            revision: info.revision ?? '?',
          })
        }
        return t('panel.vcsBaseGit', {
          revision: info.revision ?? '?',
          branch: info.branch ?? '?',
        })
      })()

      if (files.length === 0) {
        return h(
          'div',
          { className: 'dshc-panel' },
          h(Styles),
          head,
          baseLine === undefined ? null : h('div', { className: 'dshc-base' }, baseLine),
          h('div', { className: 'dshc-placeholder' }, t('panel.empty')),
        )
      }

      // Nothing pending and the handled ones are hidden: say so, and offer the
      // toggle, instead of leaving a reviewed file's diff on screen.
      if (pendingFiles.length === 0 && !showHandled) {
        return h(
          'div',
          { className: 'dshc-panel' },
          h(Styles),
          head,
          baseLine === undefined ? null : h('div', { className: 'dshc-base' }, baseLine),
          h(
            'div',
            { className: 'dshc-files' },
            h('button', {
              type: 'button',
              className: 'dshc-more',
              onClick: () => setShowHandled(true),
            }, t('panel.showHandled', { count: handledFiles.length })),
          ),
          h('div', { className: 'dshc-placeholder' }, t('panel.pendingOnly')),
        )
      }

      // The list matches the bar and the badge: what is still pending. Files that
      // were already kept stay reachable behind a toggle instead of inflating the
      // list — the count and the rows then always agree.
      const visibleFiles = showHandled ? [...pendingFiles, ...handledFiles] : pendingFiles

      // Stacked layout gets chips: a full-width row per file wastes the vertical
      // space the diff needs, while a wrapped strip of tabs reads like an editor's
      // tab bar and puts the name next to its own numbers.
      const fileChip = (file) => {
        const state = file.status === undefined || file.status === 'pending'
          ? undefined
          : t(STATUS_LABEL[file.status] ?? 'panel.statusPending')
        return h(
          'button',
          {
            key: file.path,
            type: 'button',
            className: 'dshc-chip',
            'data-selected': file.path === selected.path,
            'data-handled': file.handled === true,
            title: state === undefined ? file.display : `${file.display} · ${state}`,
            onClick: () => setSelected({ path: file.path, seq: undefined }),
          },
          state === undefined
            ? null
            : h('span', { className: 'dshc-chip__dot', 'data-status': file.status, 'aria-hidden': 'true' }),
          h('span', { className: 'dshc-chip__name' }, baseName(file.display)),
          h(
            'span',
            { className: 'dshc-chip__stat' },
            h('span', { className: 'dshc-plus' }, `+${formatStat(file.added)}`),
            h('span', { className: 'dshc-minus' }, `−${formatStat(file.deleted)}`),
          ),
        )
      }

      const fileRow = (file) => h(
        'button',
        {
          key: file.path,
          type: 'button',
          className: 'dshc-file',
          'data-selected': file.path === selected.path,
          'data-handled': file.handled === true,
          title: file.display,
          onClick: () => setSelected({ path: file.path, seq: undefined }),
        },
        h('span', { className: 'dshc-file__path', title: file.display }, baseName(file.display)),
        // The review state travels with the row: after a rewind a file can come
        // back pending, accepted or rejected, and the list has to say which.
        file.status === undefined || file.status === 'pending'
          ? null
          : h(
            'span',
            { className: 'dshc-file__status', 'data-status': file.status },
            t(STATUS_LABEL[file.status] ?? 'panel.statusPending'),
          ),
        h(
          'span',
          { className: 'dshc-file__stat' },
          h('span', { className: 'dshc-plus' }, `+${formatStat(file.added)}`),
          h('span', { className: 'dshc-minus' }, `−${formatStat(file.deleted)}`),
        ),
      )

      // The list's share of the pane; the divider rewrites it as the user drags.
      const paneStyle = layout === 'side'
        ? { width: `${split}%` }
        : { height: `${split}%`, width: '100%' }

      const fileList = h(
        'div',
        {
          className: layout === 'stack' ? 'dshc-files dshc-chips' : 'dshc-files',
          style: paneStyle,
        },
        visibleFiles.map(layout === 'stack' ? fileChip : fileRow),
        handledFiles.length === 0
          ? null
          : h('button', {
            key: 'toggle-handled',
            type: 'button',
            className: 'dshc-more',
            onClick: () => setShowHandled((value) => !value),
          }, showHandled
            ? t('panel.hideHandled')
            : t('panel.showHandled', { count: handledFiles.length })),
      )

      let diffHead
      let diffBody

      const acceptFileButton = (path) => h('button', {
        type: 'button',
        className: 'dshc-btn',
        disabled: busy !== '',
        onClick: () => run({ op: 'acceptFile', path }),
      }, t('panel.accept'))

      if (shown === undefined) {
        diffHead = h('div', { className: 'dshc-diff__head' }, h('span', { className: 'dshc-diff__path' }, shorten(selected.path)))
        diffBody = h('div', { className: 'dshc-placeholder' }, t('panel.loading'))
      } else if (shown.ok === false) {
        diffHead = h(
          'div',
          { className: 'dshc-diff__head' },
          h('span', { className: 'dshc-diff__path' }, shown.path ?? shorten(selected.path)),
        )
        diffBody = h('div', { className: 'dshc-placeholder' }, shown.error ?? t('panel.diffUnavailable'))
      } else if (shown.kind === 'binary' || shown.kind === 'oversized' || shown.coarse === true || hunks.length === 0) {
        // Nothing hunk-level to review: only file-level actions apply.
        diffHead = h(
          'div',
          { className: 'dshc-diff__head' },
          h('span', { className: 'dshc-diff__path' }, shown.display ?? shorten(selected.path)),
          h('span', { className: 'dshc-progress' }, shown.kind === 'text' && hunks.length === 0 ? t('panel.noHunks') : ''),
          h('span', { className: 'dshc-spacer' }),
          acceptFileButton(shown.path),
        )
        diffBody = h(
          'div',
          { className: 'dshc-placeholder' },
          shown.kind === 'binary'
            ? t('panel.binary')
            : shown.kind === 'oversized'
              ? t('panel.oversized')
              : shown.coarse === true ? t('panel.coarse')
                : (vcsMode ? t('panel.noVcsChanges') : t('panel.noHunks')),
        )
      } else {
        diffHead = h(
          'div',
          { className: 'dshc-diff__head' },
          h('span', { className: 'dshc-diff__path' }, shown.display ?? shorten(selected.path)),
          h('span', { className: 'dshc-progress' }, current === undefined
            ? t('panel.allHandled')
            : t('panel.hunkProgress', { index: progress.decided + 1, total: progress.total })),
          current === undefined
            ? null
            : h('button', {
              type: 'button',
              className: 'dshc-btn',
              disabled: busy !== '',
              onClick: () => run({ op: 'acceptHunk', path: shown.path, hunkIdx: current.hunkIdx }),
            }, t('panel.accept')),
          current === undefined
            ? null
            : h('button', {
              type: 'button',
              className: 'dshc-btn dshc-btn--danger',
              disabled: busy !== '',
              onClick: () => run({ op: 'rejectHunk', path: shown.path, hunkIdx: current.hunkIdx }),
            }, t('panel.reject')),
        )

        // One continuous list in file order. Every untouched region — before the
        // first hunk, between hunks, and after the last one — folds into a single
        // expandable row, the way an SVN diff collapses unchanged text. A file
        // whose change is one isolated hunk still gets the two large folds around
        // it, which is why folding is no longer hit-or-miss.
        const rows = []
        let previousEnd = 1
        // The change ordinal last labelled, so consecutive hunks of the same
        // change share one tag instead of repeating it.
        let lastTagged
        // Total lines of the file on the new side; unknown until the text arrives.
        const totalLines = fileLines.length

        const pushFold = (key, from, to) => {
          const count = to - from + 1
          if (count <= 0) return
          const open = expanded[key] === true
          const known = totalLines >= to
          rows.push(h('button', {
            key,
            type: 'button',
            className: 'dshc-fold',
            disabled: !known,
            title: known ? (open ? t('diff.fold') : t('diff.expand')) : t('diff.foldUnavailable'),
            onClick: () => {
              if (!known) return
              setExpanded((value) => ({ ...value, [key]: !open }))
            },
          },
          h('span', { className: 'dshc-fold__sign' }, open && known ? '⌃' : '⋯'),
          h('span', null, known
            ? (open ? t('diff.foldHint') : t('diff.folded', { count }))
            : t('diff.foldedUnknown', { count })),
          ))
          if (!open || !known) return
          for (let line = from; line <= to; line += 1) {
            rows.push(h('div', { key: `${key}-${line}`, className: 'dshc-line', 'data-kind': 'ctx' },
              h('span', { className: 'dshc-line__no' }, String(line)),
              h('span', { className: 'dshc-line__sign' }, ' '),
              h('span', { className: 'dshc-line__txt' }, fileLines[line - 1] ?? ''),
            ))
          }
        }

        hunks.forEach((hunk, index) => {
          pushFold(`gap-${index}`, previousEnd, hunk.newStart - 1)
          // A tag names the change a hunk belongs to, so it is drawn only when
          // that changes: repeating "第 6 次改动" above every hunk of the same
          // change just adds headers. The tag rides in the header line, so it
          // never overlaps on scroll and never becomes part of a code line.
          const rounds = shown.rounds ?? 1
          const ordinal = hunk.round ?? rounds
          const showTag = rounds > 1 && ordinal !== lastTagged
          if (showTag) lastTagged = ordinal
          rows.push(h(HunkView, {
            key: `hunk-${hunk.idx}`,
            hunk,
            state: shown.states?.[hunk.idx],
            active: current !== undefined && current.hunkIdx === hunk.idx,
            round: showTag ? ordinal : undefined,
            originTurn: hunk.originTurn,
            coarse: shown.coarse === true,
          }))
          previousEnd = hunk.newStart + hunk.newLines
        })
        // The region after the last hunk, up to the end of the file.
        if (totalLines >= previousEnd) pushFold('tail', previousEnd, totalLines)
        diffBody = h('div', { className: 'dshc-diff__body' }, rows)
      }

      return h(
        'div',
        { className: 'dshc-panel' },
        h(Styles),
        head,
        tools,
        error !== '' ? h('div', { className: 'dshc-error' }, error) : null,
        h(
          'div',
          { className: 'dshc-body', 'data-layout': layout, ref: bodyRef },
          fileList,
          h('div', {
            className: 'dshc-splitter',
            role: 'separator',
            tabIndex: 0,
            'data-dragging': dragging,
            'aria-label': t('panel.resize'),
            'aria-orientation': layout === 'side' ? 'vertical' : 'horizontal',
            'aria-valuenow': split,
            'aria-valuemin': 15,
            'aria-valuemax': 85,
            title: t('panel.resizeHint'),
            onPointerDown: beginDrag,
            onPointerMove: moveDrag,
            onPointerUp: endDrag,
            onPointerCancel: endDrag,
            // Keyboard resizing: the same divider, without a pointer.
            onKeyDown: (event) => {
              const step = event.shiftKey ? 10 : 2
              if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                event.preventDefault()
                nudgeSplit(-step)
              } else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                event.preventDefault()
                nudgeSplit(step)
              }
            },
          }),
          h('div', { className: 'dshc-diff' }, diffHead, diffBody),
        ),
      )
    }

    /**
     * The plugin's own configuration control, drawn on its bundle page.
     *
     * DSH renders no form from a plugin's `Config` alone: the Plugins page
     * declares `plugins.bundle.config` / `plugins.row.config` and renders
     * whichever occupant registers. For the bundle seat the page passes no
     * form, so the occupant reads the value and writes through the client
     * `configForms` service itself — the namespace is this plugin's row id.
     * The Host side must mark the field `.volatile()` for the namespace to
     * exist in that document at all.
     */
    const CONFIG_NS = 'dsh-changes'

    function NativeCardConfig(props) {
      const view = props.view
      const direct = props.form
      // The client service can arrive after this module loads, so resolution
      // retries a few times instead of latching `undefined` forever.
      const [attempt, setAttempt] = useState(0)
      const resolved = useMemo(() => {
        if (direct !== undefined) return direct
        try {
          const service = runtime.configForms()
          if (service === undefined) return undefined
          const created = service.get(CONFIG_NS)
          return {
            getSnapshot: () => created.getSnapshot(),
            subscribe: (listener) => created.subscribe(listener),
            set: (field, value) => created.set(field, value),
          }
        } catch {
          return undefined
        }
      }, [direct, attempt])

      useEffect(() => {
        if (resolved !== undefined || attempt >= 5) return undefined
        const timer = setTimeout(() => setAttempt((value) => value + 1), 400)
        return () => clearTimeout(timer)
      }, [resolved, attempt])

      const [, bump] = useState(0)
      useEffect(() => {
        if (resolved === undefined || typeof resolved.subscribe !== 'function') return undefined
        return resolved.subscribe(() => bump((value) => value + 1))
      }, [resolved])

      const snapshot = resolved === undefined
        ? undefined
        : typeof resolved.getSnapshot === 'function' ? resolved.getSnapshot() : resolved.state
      const value = snapshot?.value ?? {}
      const hidden = value.hideNativeChangesCard !== false
      const [pending, setPending] = useState(false)
      const [note, setNote] = useState('')
      const reported = useRef('')

      // One diagnostic per state, so the Host log can say what the page handed
      // over even when the rendered result cannot be seen here.
      useEffect(() => {
        const report = JSON.stringify({
          slot: props['data-slot'] ?? 'unknown',
          view,
          hasForm: direct !== undefined,
          hasService: resolved !== undefined,
          status: snapshot?.status ?? 'none',
          writable: snapshot?.writable,
          value: snapshot?.value,
        })
        if (reported.current === report) return
        reported.current = report
        void sendAction({ sessionId: '', op: 'debug', message: `config view ${report}` }).catch(() => {})
      }, [direct, resolved, snapshot?.status, snapshot?.writable, snapshot?.value])

      if (view === 'summary') return h('span', null, t('cfg.title'))

      const toggle = async () => {
        if (resolved === undefined || snapshot?.writable !== true || pending) return
        setPending(true)
        setNote('')
        try {
          const accepted = await resolved.set('hideNativeChangesCard', !hidden)
          if (!accepted) setNote(t('cfg.saveFailed'))
        } catch (error) {
          setNote(error instanceof Error ? error.message : String(error))
        } finally {
          setPending(false)
        }
      }

      const control = resolved === undefined
        ? h('span', { className: 'dshc-muted' }, t('cfg.noChannel'))
        : snapshot === undefined || snapshot.status === 'loading'
          ? h('span', { className: 'dshc-muted' }, t('panel.loading'))
          : snapshot.status === 'unavailable' || snapshot.writable !== true
            ? h('span', { className: 'dshc-muted' }, t('cfg.readOnly'))
            : h(
              'span',
              { className: 'dshc-cfg__ctrl' },
              h('span', { className: 'dshc-muted' }, hidden ? t('cfg.hidden') : t('cfg.shown')),
              h('button', {
                type: 'button',
                className: 'dshc-switch',
                role: 'switch',
                'aria-checked': hidden,
                'aria-label': t('cfg.title'),
                disabled: pending,
                onClick: toggle,
              }),
            )

      return h(
        'section',
        { className: 'dshc-cfg' },
        h(Styles),
        h(
          'div',
          { className: 'dshc-cfg__main' },
          h('div', { className: 'dshc-cfg__title' }, t('cfg.title')),
          h('div', { className: 'dshc-cfg__desc' }, t('cfg.desc')),
          h('div', { className: 'dshc-cfg__note' }, t('cfg.note')),
          note !== '' ? h('div', { className: 'dshc-bad' }, note) : null,
        ),
        control,
      )
    }

    // ---------------------------------------------------------------- activation

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'sidebarRight'],
      apply(ctx) {
        // Copy: register both dictionaries when the locale service accepts a
        // plain namespace, and fall back to the built-in zh table otherwise.
        try {
          ctx.locale.register('dshChanges', 'zh', DICT.zh)
          ctx.locale.register('dshChanges', 'en', DICT.en)
          const bound = ctx.locale.bind('dshChanges')
          runtime.translate = (key, params) => {
            let text
            try {
              text = bound(key, params)
            } catch {
              text = undefined
            }
            if (typeof text !== 'string' || text === key) return fill(DICT.zh[key] ?? key, params)
            return params === undefined ? text : fill(text, params)
          }
          ctx.effect(() => ctx.locale.subscribe(() => {
            localeStore.set({ rev: localeStore.get().rev + 1 })
          }), 'dsh-changes: locale changes')
        } catch {
          runtime.translate = (key, params) => fill(DICT.zh[key] ?? key, params)
        }

        runtime.configForms = () => ctx.get('configForms')

        runtime.openPanel = (path, seq) => {
          if (typeof path === 'string' && path !== '') {
            focusStore.set({ path, seq, rev: focusStore.get().rev + 1 })
          }
          try {
            ctx.sidebarRight.openTab(KIND)
          } catch {
            // Opening the page is best effort; the file is still selected.
          }
        }

        // The review bar above the composer.
        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: BAR_ID,
          order: 25,
        }, (props) => h(
          Boundary,
          { className: 'dshc-bar', label: t('tab.title') },
          h(ChangesBar, props),
        )))

        // The right sidebar page type, plus its guide entry so the page is
        // reachable from the sidebar's own "+" catalog.
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: TAB_ID,
          kind: KIND,
          title: () => t('tab.title'),
          guide: [{
            id: 'changes',
            order: 30,
            title: () => t('tab.title'),
            description: () => t('tab.guide'),
          }],
        }), 'dsh-changes: tab type')

        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: TAB_ID,
        }, (props) => h(
          Boundary,
          { className: 'dshc-panel', label: t('tab.title') },
          h(ChangesPanel, props),
        ))), 'dsh-changes: panel body')

        // The configuration control on the Plugins page. The bundle key renders
        // it on this bundle's page; the row key gives the single row its own
        // configure page. Both are needed for either surface to exist at all.
        const packageName = 'dsh-changes'
        const rowId = 'dsh-changes'
        ctx.effect(() => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: packageName,
        }, (props) => h(Boundary, { className: 'dshc-cfg', label: t('cfg.title') },
          h(NativeCardConfig, { ...props, 'data-slot': 'plugins.bundle.config' }))),
        'dsh-changes: bundle config')

        ctx.effect(() => ctx.slots.register({
          name: 'plugins.row.config',
          key: `${packageName}#${rowId}`,
        }, (props) => h(Boundary, { className: 'dshc-cfg', label: t('cfg.title') },
          h(NativeCardConfig, { ...props, 'data-slot': 'plugins.row.config' }))),
        'dsh-changes: row config')
      },
    }
  },
})
