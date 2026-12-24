import { isFreshOpportunity, type Sch } from '../data'
import { match, type Profile } from '../match'
import type { App } from '../store'
import { isActiveStatus } from './lifecycle'

export type FundingConflict = {
  aId: string
  aName: string
  bId: string
  bName: string
  reason: string
}

export type UnknownFundingItem = {
  id: string
  name: string
  benefits: string[]
}

export type FundingOverview = {
  confirmedTotal: number
  confirmedNumericCount: number
  confirmedUnknownItems: UnknownFundingItem[]
  potentialRawTotal: number
  potentialCombinableTotal: number
  excludedOverlapAmount: number
  potentialNumericCount: number
  potentialUnknownItems: UnknownFundingItem[]
  conflicts: FundingConflict[]
  annualExpense: number | null
  confirmedGap: number | null
  projectedGap: number | null
}

type Node = {
  app: App
  s: Sch
  amount: number
}

function conflictReason(a: Node, b: Node): string | null {
  if (
    a.app.exclusiveGroup &&
    b.app.exclusiveGroup &&
    a.app.exclusiveGroup.trim().toLowerCase() ===
      b.app.exclusiveGroup.trim().toLowerCase()
  ) {
    return `Same exclusivity group (${a.app.exclusiveGroup.trim()})`
  }
  if (
    a.s.levels.length > 0 &&
    b.s.levels.length > 0 &&
    !a.s.levels.some((l) => b.s.levels.includes(l))
  ) {
    return 'Disjoint study levels cannot be held simultaneously'
  }
  if (
    !a.s.states.includes('All') &&
    !b.s.states.includes('All') &&
    !a.s.states.some((st) => b.s.states.includes(st))
  ) {
    return 'Different state domicile requirements'
  }
  if (a.s.provider === b.s.provider) {
    return `Same provider (${a.s.provider})`
  }
  return null
}

/** Exact max-weight independent set over small conflict components; greedy fallback if huge. */
function maxCombinableSum(nodes: Node[], edges: Set<string>[]): number {
  const n = nodes.length
  if (n === 0) return 0
  const visited = new Array<boolean>(n).fill(false)
  let total = 0

  for (let start = 0; start < n; start++) {
    if (visited[start]) continue
    const comp: number[] = []
    const queue = [start]
    visited[start] = true
    while (queue.length) {
      const cur = queue.shift()!
      comp.push(cur)
      for (let nxt = 0; nxt < n; nxt++) {
        if (!visited[nxt] && edges[cur].has(nodes[nxt].s.id)) {
          visited[nxt] = true
          queue.push(nxt)
        }
      }
    }

    if (comp.length === 1) {
      total += nodes[comp[0]].amount
      continue
    }

    if (comp.length <= 20) {
      let best = 0
      const chosen: number[] = []
      const dfs = (idx: number, acc: number) => {
        if (idx === comp.length) {
          if (acc > best) best = acc
          return
        }
        const remaining = comp
          .slice(idx)
          .reduce((sum, ci) => sum + nodes[ci].amount, 0)
        if (acc + remaining <= best) return

        const candidate = comp[idx]
        const canPick = chosen.every(
          (picked) => !edges[picked].has(nodes[candidate].s.id),
        )
        if (canPick) {
          chosen.push(candidate)
          dfs(idx + 1, acc + nodes[candidate].amount)
          chosen.pop()
        }
        dfs(idx + 1, acc)
      }
      dfs(0, 0)
      total += best
    } else {
      const sorted = [...comp].sort((a, b) => nodes[b].amount - nodes[a].amount)
      const picked = new Set<string>()
      for (const idx of sorted) {
        const node = nodes[idx]
        const blocked = [...picked].some((id) => edges[idx].has(id))
        if (!blocked) {
          picked.add(node.s.id)
          total += node.amount
        }
      }
    }
  }

  return total
}

export function calculateFundingOverview(
  apps: readonly App[],
  catalog: readonly Sch[],
  annualExpense: number | null = null,
  profile?: Profile,
): FundingOverview {
  const byId = new Map(catalog.map((s) => [s.id, s]))

  let confirmedTotal = 0
  let confirmedNumericCount = 0
  const confirmedUnknownItems: UnknownFundingItem[] = []
  const confirmedNodes: Node[] = []

  const potentialNodes: Node[] = []
  const potentialUnknownItems: UnknownFundingItem[] = []

  for (const app of apps) {
    const s = byId.get(app.id)
    if (!s) continue

    if (app.status === 'awarded') {
      const knownAmount =
        app.awardedAmount !== undefined && app.awardedAmount !== null
          ? app.awardedAmount
          : s.amount
      if (knownAmount !== null && Number.isFinite(knownAmount)) {
        confirmedTotal += knownAmount
        confirmedNumericCount += 1
        confirmedNodes.push({ app, s, amount: knownAmount })
      } else {
        confirmedUnknownItems.push({
          id: s.id,
          name: s.name,
          benefits: s.benefits ?? [],
        })
      }
      continue
    }

    if (!isActiveStatus(app.status) || !isFreshOpportunity(s) || (profile && match(s, profile).eligibility === 'not-eligible')) continue

    if (s.amount !== null && Number.isFinite(s.amount)) {
      potentialNodes.push({ app, s, amount: s.amount })
    } else {
      potentialUnknownItems.push({
        id: s.id,
        name: s.name,
        benefits: s.benefits ?? [],
      })
    }
  }

  const conflicts: FundingConflict[] = []

  // Exclude active items that conflict with already confirmed awards first.
  const compatiblePotentialNodes: Node[] = []
  for (const pot of potentialNodes) {
    let blockedByAward = false
    for (const conf of confirmedNodes) {
      const reason = conflictReason(conf, pot)
      if (reason) {
        blockedByAward = true
        conflicts.push({
          aId: conf.s.id,
          aName: conf.s.name,
          bId: pot.s.id,
          bName: pot.s.name,
          reason: `${reason} (confirmed award takes precedence)`,
        })
      }
    }
    if (!blockedByAward) compatiblePotentialNodes.push(pot)
  }

  const edges: Set<string>[] = compatiblePotentialNodes.map(() => new Set<string>())
  for (let i = 0; i < compatiblePotentialNodes.length; i++) {
    for (let j = i + 1; j < compatiblePotentialNodes.length; j++) {
      const reason = conflictReason(
        compatiblePotentialNodes[i],
        compatiblePotentialNodes[j],
      )
      if (reason) {
        edges[i].add(compatiblePotentialNodes[j].s.id)
        edges[j].add(compatiblePotentialNodes[i].s.id)
        conflicts.push({
          aId: compatiblePotentialNodes[i].s.id,
          aName: compatiblePotentialNodes[i].s.name,
          bId: compatiblePotentialNodes[j].s.id,
          bName: compatiblePotentialNodes[j].s.name,
          reason,
        })
      }
    }
  }

  const potentialRawTotal = potentialNodes.reduce((sum, n) => sum + n.amount, 0)
  const potentialCombinableTotal = maxCombinableSum(compatiblePotentialNodes, edges)
  const excludedOverlapAmount = Math.max(0, potentialRawTotal - potentialCombinableTotal)

  const validExpense =
    annualExpense !== null && Number.isFinite(annualExpense) && annualExpense >= 0
      ? annualExpense
      : null

  return {
    confirmedTotal,
    confirmedNumericCount,
    confirmedUnknownItems,
    potentialRawTotal,
    potentialCombinableTotal,
    excludedOverlapAmount,
    potentialNumericCount: potentialNodes.length,
    potentialUnknownItems,
    conflicts,
    annualExpense: validExpense,
    confirmedGap:
      validExpense !== null ? Math.max(0, validExpense - confirmedTotal) : null,
    projectedGap:
      validExpense !== null
        ? Math.max(0, validExpense - (confirmedTotal + potentialCombinableTotal))
        : null,
  }
}
