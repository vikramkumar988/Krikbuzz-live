// The classifier may resolve paraphrases. It cannot establish whether a
// named player, event or fictional premise exists in this innings.
const matchWords=new Set(('a about after all and are at ball balls batter batters batting been best biggest boundaries boundary bowled bowler bowling can chase chasing completed could cricketer current currently did do during extras far for from give got happened has have highest hit how in innings is it last latest leading live many match me most much need needed now of on over overs please previous rate required right run runs s score scored scorer scoring show six sixes so still sum summarize summary taken target team tell the this to took up was we were what which who wicket wickets win winning with would you').split(' '))
export function generalMatchQuestion(question:string){
  const words=question.normalize('NFKC').toLowerCase().split(/[\s.,?!'’\-]+/).filter(Boolean)
  return words.length>0&&words.every(word=>matchWords.has(word))
}

// Conservative offline grammar. Unknown entities and instructions are refused.
export function localIntent(question:string) {
  const q=question.normalize('NFKC').replace(/।$/,'').replace(/\s+/g,' ').trim().toLowerCase().replace(/[?!.]+$/,'').replace(/^please\s+/,'').replace(/\s+please$/,'').trim()
  const patterns:[RegExp,string][]=[
    [/^(?:who scored the most|who (?:is|was) leading)$/, 'top'],
    [/^(?:score|what was the score at the end of my recap)$/, 'score'],
    [/^who was the last wicket$/, 'wicket'],
    [/^(?:how many (?:runs )?came from (?:boundaries|fours and sixes)(?: in the recap)?|boundary runs)$/, 'boundaries'],
    [/^how many extras in the recap$/, 'extras'],
    [/^(?:what(?: is|'s) (?:the )?(?:current |last )?partnership|current partnership|how many runs (?:has|have) (?:this|the) pair (?:added|scored))$/, 'partnership'],
    [/^(?:which over (?:changed the match the most|had the most runs|was the most expensive)|(?:what was the )?highest[- ]scoring over)$/, 'bigOver'],
    [/^(?:who (?:scored|made) (?:the )?most runs (?:from|through) boundaries|who scored (?:the )?most boundary runs)$/, 'boundaryRuns'],
    [/^(?:which bowler (?:had the (?:best|lowest) economy(?: rate)?|conceded the fewest runs per over)|most economical bowler)$/, 'economy'],
    [/^(?:who (?:hit|has hit) (?:the )?most sixes|most sixes)$/, 'sixLeader'],
    [/^(?:explain (?:the )?(?:current )?match situation|match situation|what(?:'s| is) happening)$/, 'situation'],
    [/^(?:what happened while i was offline|what did i miss)$/, 'range'],
    [/^(?:how many (?:dot balls|dots)(?: were there)?|dot balls)$/, 'dots'],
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
  const compare=/^(?:how did both teams (?:compare|perform)|compare (?:both )?(?:teams|innings)) after ([1-5]|one|two|three|four|five) overs?$/.exec(q)
  if(compare)return {intent:'compare',over:Number(compare[1])||['','one','two','three','four','five'].indexOf(compare[1])}
  const over=/^(?:what happened in|how many runs (?:came in|in)|summarize) over ([1-5])$/.exec(q)
  if(over)return {intent:'over',over:Number(over[1])}
  const range=/^what did i miss between #?(\d+) and #?(\d+)(?: inclusive)?$/.exec(q)
  const after=/^what changed from after #?(\d+) through #?(\d+)$/.exec(q)
  if(range||after){
    const values=(range||after)!
    const from=Number(values[1])+Number(!!after),to=Number(values[2])
    if(Number.isSafeInteger(from)&&Number.isSafeInteger(to)&&from>0&&to>=from)return {intent:'range',from,to}
  }
  const delivery=/^(?:what was the score after (?:delivery|ball)\s*#?|score after (?:delivery|ball)\s*#?)(\d+)$/.exec(q)
  if(delivery&&Number.isSafeInteger(Number(delivery[1]))&&Number(delivery[1])>0)return {intent:'score',seq:Number(delivery[1])}
  return {intent:'unsupported'}
}

// Only complete phrases match. No untrusted text is inserted into answers.
export function regionalQuestion(question:string){
  const q=question.normalize('NFKC').trim().toLowerCase().replace(/[?!.।]+$/,'').replace(/\s+/g,' ').trim()
  const phrases:[RegExp,string][]=[
    [/^(?:(?:abhi |abhi ka )?score (?:kya|kitna) hai|score batao|(?:अभी (?:का )?)?स्कोर (?:क्या|कितना) है|स्कोर बताओ)$/,'score'],
    [/^(?:(?:abhi |(?:match )?jeetne ke liye )?kitne runs? (?:chahiye|chaiye|chahie|bache hain)|(?:अभी |(?:मैच )?जीतने के लिए )?कितने रन (?:चाहिए|बाकी हैं))$/,'chase'],
    [/^(?:(?:sabse|sab se) (?:zyada|jyada|zada) (?:six(?:es)?|chhakke|chakke) kisne (?:maare|mare|lagaye)|सबसे (?:ज्यादा|ज़्यादा|अधिक) छक्के किसने (?:मारे|लगाए))$/,'sixLeader'],
    [/^(?:(?:pichle|pichhle|last) over (?:mein|me|mai) kya hua|पिछले ओवर में क्या हुआ)$/,'lastOver'],
    [/^(?:(?:last|pichla) wicket kisne liya|(?:आखिरी|पिछला) विकेट किसने लिया)$/,'wicket'],
    [/^(?:(?:sabse|sab se) (?:zyada|jyada|zada) runs? kisne banaye|top scorer kaun hai|सबसे (?:ज्यादा|ज़्यादा|अधिक) रन किसने बनाए)$/,'top'],
    [/^(?:kitne (?:six(?:es)?|chhakke|chakke) (?:lage|hue)|कितने छक्के लगे)$/,'sixes'],
    [/^(?:run rate (?:kya|kitna) hai|रन रेट (?:क्या|कितना) है)$/,'rate'],
    [/^(?:maine kya miss kiya|मैंने क्या मिस किया|मेरे जाने के बाद क्या हुआ)$/,'range'],
    [/^(?:partnership kitni hai|साझेदारी कितनी है)$/,'partnership']
  ]
  const intent=phrases.find(([pattern])=>pattern.test(q))?.[1]
  return intent?{intent,hindi:/[\u0900-\u097F]/.test(q)}:null
}
