// Conservative offline grammar. Unknown entities and instructions are refused.
export function localIntent(question:string) {
  const q=question.trim().toLowerCase().replace(/[?!.]+$/,'').replace(/^please\s+/,'').replace(/\s+please$/,'').trim()
  const patterns:[RegExp,string][]=[
    [/^(?:who (?:is|was) (?:the )?top (?:scorer|batter)|who has (?:the )?most runs)$/, 'top'],
    [/^(?:what(?: is|'s) (?:the )?(?:current |live )?score|what is the score now)$/, 'score'],
    [/^(?:who (?:took|bowled) (?:the )?last wicket|who got the last wicket)$/, 'wicket'],
    [/^(?:how many sixes (?:have been hit|are there)|how many sixes)$/, 'sixes'],
    [/^(?:what(?: is|'s) (?:the )?(?:current |live )?run rate|what is the current run rate)$/, 'rate'],
    [/^(?:how many runs (?:are |are still )?required to win|how many runs (?:are )?needed to win|what is the (?:chase )?target)$/, 'chase'],
    [/^(?:what happened (?:in|during) (?:the )?last over|summarize (?:the )?last over)$/, 'lastOver'],
    [/^(?:which bowler (?:has|took|has taken) (?:the )?most wickets|who (?:has|took) (?:the )?most wickets)$/, 'bowler'],
    [/^(?:who scored (?:the )?most boundaries|who (?:has|hit) (?:the )?most boundaries)$/, 'boundaryLeader'],
    [/^(?:how many extras (?:were (?:there|bowled)|have been bowled)|how many extras)$/, 'extras']
  ]
  for(const [pattern,intent] of patterns)if(pattern.test(q))return {intent}
  if(/^(?:what changed while i was away|summarize (?:the )?(?:missed|selected) (?:play|deliveries))$/.test(q))return {intent:'range'}
  const delivery=/^(?:what was the score after (?:delivery|ball)\s*#?|score after (?:delivery|ball)\s*#?)(\d+)$/.exec(q)
  if(delivery&&Number.isSafeInteger(Number(delivery[1]))&&Number(delivery[1])>0)return {intent:'score',seq:Number(delivery[1])}
  return {intent:'unsupported'}
}
