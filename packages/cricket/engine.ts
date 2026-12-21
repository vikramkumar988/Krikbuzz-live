export const teams = [
  { name: 'Kashi Kites', short: 'KAS', players: ['Arjun Rao','Dev Mehta','Kabir Shah','Neel Joshi','Ishaan Sen','Ravi Das','Aman Sethi','Veer Nair','Yash Gill','Adil Khan','Rohan Roy'] },
  { name: 'Howrah Hawks', short: 'HOW', players: ['Ayan Bose','Rit Banerjee','Samar Dutta','Neil Ghosh','Arif Ali','Pran Sen','Kunal Pal','Imran Roy','Soham Das','Kabir Dey','Rahul Nath'] }
] as const
export type Delivery = { batRuns: number; wide: boolean; noBall: boolean; wicket: boolean }
export type Innings = {
  runs: number; wickets: number; legal: number; bat: number; extras: number
  freeHit: boolean; done: boolean; striker: number; nonStriker: number; next: number
  batters: { runs: number; balls: number; fours: number; sixes: number; out: boolean }[]
  bowlers: { runs: number; legal: number; wickets: number }[]
  overRuns: Record<number, number>; overEvents: Record<number, number>
}
export const overs = (legal: number) => Math.floor(legal / 6) + '.' + legal % 6
export const crr = (runs: number, legal: number) => legal ? Number((runs * 6 / legal).toFixed(2)) : null
export const bucketIndex = (runs: number) => runs < 6 ? 0 : runs < 11 ? 1 : 2
export const points = (bucket: string, runs: number) => {
  const p = ['0-5','6-10','11+'].indexOf(bucket)
  if (p < 0) throw Error('Invalid bucket')
  const d = Math.abs(p - bucketIndex(runs))
  return d === 0 ? 10 : d === 1 ? 3 : 0
}
export function createInnings(target: number | null = null, limit = 30): Innings {
  if (limit < 1 || limit % 6 !== 0 || (target !== null && target < 1)) throw Error('Invalid innings configuration')
  return { runs: 0, wickets: 0, legal: 0, bat: 0, extras: 0, freeHit: false, done: false,
    striker: 0, nonStriker: 1, next: 2,
    batters: Array.from({length: 11}, () => ({runs:0,balls:0,fours:0,sixes:0,out:false})),
    bowlers: Array.from({length: 11}, () => ({runs:0,legal:0,wickets:0})),
    overRuns: {}, overEvents: {} }
}
export const bowlerIndex = (legal: number) => [8, 9, 10, 7, 6][Math.floor(legal / 6) % 5]
export function applyDelivery(previous: Innings, input: Delivery, target: number | null = null, limit = 30): Innings {
  if (previous.done) throw Error('Innings already closed')
  if (![0,1,2,3,4,6].includes(input.batRuns) || (input.wide && (input.noBall || input.batRuns !== 0)) ||
      (input.wicket && (input.wide || input.noBall || previous.freeHit || input.batRuns !== 0))) throw Error('Invalid delivery')
  const s = structuredClone(previous)
  const over = Math.floor(s.legal / 6) + 1
  const extra = Number(input.wide || input.noBall)
  const legal = extra === 0
  const batter = s.batters[s.striker], bowler = s.bowlers[bowlerIndex(s.legal)]
  s.runs += input.batRuns + extra
  s.bat += input.batRuns
  s.extras += extra
  s.legal += Number(legal)
  s.wickets += Number(input.wicket)
  batter.runs += input.batRuns
  batter.balls += Number(legal)
  batter.fours += Number(input.batRuns === 4)
  batter.sixes += Number(input.batRuns === 6)
  batter.out = input.wicket
  bowler.runs += input.batRuns + extra
  bowler.legal += Number(legal)
  bowler.wickets += Number(input.wicket)
  s.overRuns[over] = (s.overRuns[over] ?? 0) + input.batRuns + extra
  s.overEvents[over] = (s.overEvents[over] ?? 0) + 1
  s.freeHit = input.noBall || (s.freeHit && input.wide)
  s.done = s.wickets === 10 || s.legal >= limit || (target !== null && s.runs >= target)
  if (input.wicket && !s.done) s.striker = s.next++
  if (input.batRuns % 2 === 1) [s.striker, s.nonStriker] = [s.nonStriker, s.striker]
  if (legal && s.legal % 6 === 0) [s.striker, s.nonStriker] = [s.nonStriker, s.striker]
  if (s.done) s.freeHit = false
  return s
}
export type Match = {
  cycleId: number; innings: number; current: Innings; first: Innings | null
  result: string | null; lastResult: { cycleId: number; innings: Innings; first: Innings; text: string } | null
}
export const newMatch = (): Match => ({cycleId:1, innings:1, current:createInnings(), first:null, result:null, lastResult:null})
export const battingTeam = (m: Match) => (m.cycleId + m.innings - 2) % 2
export function nextPrediction(m: Match) {
  const over = Math.floor(m.current.legal / 6) + 1
  const started = Boolean(m.current.overEvents[over])
  const next = started ? over + 1 : over
  if (next <= 5) return {cycleId:m.cycleId, innings:m.innings, over:next}
  return {cycleId:m.cycleId + Number(m.innings === 2), innings:m.innings === 1 ? 2 : 1, over:1}
}
export function describeMatch(m: Match, latestSeq: number, id = 'demo') {
  const s=m.current, team=battingTeam(m)
  return {id,latestSeq,cycleId:m.cycleId,innings:m.innings,over:Math.floor(s.legal/6)+1,
    score:{runs:s.runs,wickets:s.wickets,legal:s.legal,overs:overs(s.legal),crr:crr(s.runs,s.legal)},
    battingTeam:teams[team].short,bowlingTeam:teams[1-team].short,
    target:m.innings===2 ? m.first!.runs+1 : null,limit:30,nextPrediction:nextPrediction(m),
    striker:teams[team].players[s.striker],nonStriker:teams[team].players[s.nonStriker],
    bowler:teams[1-team].players[bowlerIndex(s.legal)],
    teams:teams.map(t=>({name:t.name,short:t.short,players:t.players})),state:m}
}
export function advance(m: Match, input: Delivery) {
  const before = m.current
  const team = battingTeam(m)
  const over = Math.floor(before.legal / 6) + 1
  const after = applyDelivery(before, input, m.innings === 2 ? (m.first?.runs ?? 0) + 1 : null)
  const detail = {cycleId:m.cycleId, innings:m.innings, over, legalBalls:after.legal,
    striker:teams[team].players[before.striker], nonStriker:teams[team].players[before.nonStriker],
    bowler:teams[1-team].players[bowlerIndex(before.legal)],
    battingTeam:teams[team].short, bowlingTeam:teams[1-team].short,
    scoreAfter:{runs:after.runs,wickets:after.wickets,legal:after.legal,overs:overs(after.legal),crr:crr(after.runs,after.legal)},
    inningsDone:after.done}
  const n = structuredClone(m)
  n.current = after
  if (after.done && m.innings === 1) {
    n.first = after; n.innings = 2; n.current = createInnings()
  } else if (after.done) {
    const first = m.first!
    const text = after.runs > first.runs ? teams[team].name + ' won by ' + (10-after.wickets) + ' wickets' :
      after.runs === first.runs ? 'Match tied' : teams[1-team].name + ' won by ' + (first.runs-after.runs) + ' runs'
    n.lastResult = {cycleId:m.cycleId, innings:after, first, text}
    n.result = text; n.cycleId++; n.innings = 1; n.first = null; n.current = createInnings()
  }
  return {match:n, detail, overClosed:after.done || (after.legal > before.legal && after.legal % 6 === 0),
    overTotal:after.overRuns[over], inningsDone:after.done}
}
// A reproducible PRNG. The durable sequence and cycle seed each simulated outcome.
export function generate(m: Match, seq: number): Delivery {
  let x = (Math.imul(seq ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(m.cycleId, 0xc2b2ae35)) >>> 0
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15
  const r = (x >>> 0) % 100
  if (r < 5) return {batRuns:0,wide:true,noBall:false,wicket:false}
  if (r < 8) return {batRuns:0,wide:false,noBall:true,wicket:false}
  if (r < 15 && !m.current.freeHit) return {batRuns:0,wide:false,noBall:false,wicket:true}
  const batRuns = r < 37 ? 0 : r < 62 ? 1 : r < 75 ? 2 : r < 79 ? 3 : r < 94 ? 4 : 6
  return {batRuns,wide:false,noBall:false,wicket:false}
}
