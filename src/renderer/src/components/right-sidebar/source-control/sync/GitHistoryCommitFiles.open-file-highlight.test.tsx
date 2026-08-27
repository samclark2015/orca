// @vitest-environment happy-dom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { GitBranchChangeEntry } from '../../../../../../shared/git-diff-compare-types'
import { GitHistoryCommitFiles, type GitHistoryCommitFilesState } from './git-history-commit-files'

const WORKTREE_ID = 'wt-1'
const COMMIT_OID = 'abc123'

const mocks = vi.hoisted(() => ({
  state: {} as Record<string, unknown>
}))

vi.mock('@/store', () => {
  const useAppStore = Object.assign(
    (selector?: (state: Record<string, unknown>) => unknown) =>
      selector ? selector(mocks.state) : mocks.state,
    {
      getState: () => mocks.state
    }
  )
  return { useAppStore }
})

function commitEntry(path: string, status: GitBranchChangeEntry['status'] = 'modified'): GitBranchChangeEntry {
  return { path, status }
}

function readyState(entries: GitBranchChangeEntry[]): GitHistoryCommitFilesState {
  return { status: 'ready', entries }
}

function resetState(overrides: Partial<Record<string, unknown>> = {}): void {
  vi.clearAllMocks()
  mocks.state = {
    openFiles: [],
    activeFileIdByWorktree: {},
    activeTabTypeByWorktree: {},
    ...overrides
  }
}

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  resetState()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

function renderCommitFiles(entries: GitBranchChangeEntry[]): void {
  act(() => {
    root.render(
      <GitHistoryCommitFiles
        state={readyState(entries)}
        worktreeId={WORKTREE_ID}
        commitOid={COMMIT_OID}
        onOpenFile={vi.fn()}
      />
    )
  })
}

function row(path: string): Element | null {
  return container.querySelector(`[data-source-control-path="${path}"][data-source-control-area="commit"]`)
}

function isHighlighted(element: Element | null): boolean {
  if (!element) {
    return false
  }
  return (
    element.getAttribute('data-current') === 'true' &&
    element.classList.contains('bg-accent') &&
    !element.classList.contains('bg-accent/40')
  )
}

describe('GitHistoryCommitFiles open-file highlight', () => {
  it('highlights the row whose commit diff is the active editor tab', () => {
    resetState({
      openFiles: [
        {
          id: 'tab-1',
          worktreeId: WORKTREE_ID,
          relativePath: 'src/file.ts',
          diffSource: 'commit',
          commitCompare: { commitOid: COMMIT_OID }
        }
      ],
      activeFileIdByWorktree: { [WORKTREE_ID]: 'tab-1' },
      activeTabTypeByWorktree: { [WORKTREE_ID]: 'editor' }
    })
    renderCommitFiles([
      commitEntry('src/file.ts'),
      commitEntry('src/other.ts')
    ])

    expect(isHighlighted(row('src/file.ts'))).toBe(true)
    expect(isHighlighted(row('src/other.ts'))).toBe(false)
  })

  it('does not highlight any row when the active tab is from a different commit', () => {
    resetState({
      openFiles: [
        {
          id: 'tab-1',
          worktreeId: WORKTREE_ID,
          relativePath: 'src/file.ts',
          diffSource: 'commit',
          commitCompare: { commitOid: 'different-commit' }
        }
      ],
      activeFileIdByWorktree: { [WORKTREE_ID]: 'tab-1' },
      activeTabTypeByWorktree: { [WORKTREE_ID]: 'editor' }
    })
    renderCommitFiles([commitEntry('src/file.ts')])

    expect(isHighlighted(row('src/file.ts'))).toBe(false)
  })

  it('does not highlight any row when the visible tab type is not editor', () => {
    resetState({
      openFiles: [
        {
          id: 'tab-1',
          worktreeId: WORKTREE_ID,
          relativePath: 'src/file.ts',
          diffSource: 'commit',
          commitCompare: { commitOid: COMMIT_OID }
        }
      ],
      activeFileIdByWorktree: { [WORKTREE_ID]: 'tab-1' },
      activeTabTypeByWorktree: { [WORKTREE_ID]: 'terminal' }
    })
    renderCommitFiles([commitEntry('src/file.ts')])

    expect(isHighlighted(row('src/file.ts'))).toBe(false)
  })

  it('does not highlight when the active tab is an unstaged diff with the same path', () => {
    resetState({
      openFiles: [
        {
          id: 'tab-1',
          worktreeId: WORKTREE_ID,
          relativePath: 'src/file.ts',
          diffSource: 'unstaged'
        }
      ],
      activeFileIdByWorktree: { [WORKTREE_ID]: 'tab-1' },
      activeTabTypeByWorktree: { [WORKTREE_ID]: 'editor' }
    })
    renderCommitFiles([commitEntry('src/file.ts')])

    expect(isHighlighted(row('src/file.ts'))).toBe(false)
  })

  it('does not highlight when worktreeId is not provided', () => {
    resetState({
      openFiles: [
        {
          id: 'tab-1',
          worktreeId: WORKTREE_ID,
          relativePath: 'src/file.ts',
          diffSource: 'commit',
          commitCompare: { commitOid: COMMIT_OID }
        }
      ],
      activeFileIdByWorktree: { [WORKTREE_ID]: 'tab-1' },
      activeTabTypeByWorktree: { [WORKTREE_ID]: 'editor' }
    })
    act(() => {
      root.render(
        <GitHistoryCommitFiles
          state={readyState([commitEntry('src/file.ts')])}
          commitOid={COMMIT_OID}
          onOpenFile={vi.fn()}
        />
      )
    })

    expect(isHighlighted(row('src/file.ts'))).toBe(false)
  })

  it('each row has data-source-control-path and data-source-control-area="commit" attributes', () => {
    resetState()
    renderCommitFiles([commitEntry('src/a.ts'), commitEntry('src/b.ts')])

    const rowA = row('src/a.ts')
    const rowB = row('src/b.ts')
    expect(rowA?.getAttribute('data-source-control-area')).toBe('commit')
    expect(rowB?.getAttribute('data-source-control-area')).toBe('commit')
    expect(rowA?.getAttribute('data-current')).toBeNull()
    expect(rowB?.getAttribute('data-current')).toBeNull()
  })
})
