// Serialize a fixed high-water history in bounded batches.
export async function* serializeHistory(
  since:number, high:number, read:(cursor:number,high:number)=>Promise<{seq:number}[]>
) {
  yield '{"balls":['
  let cursor=since, first=true
  while(cursor<high){
    const rows=await read(cursor,high)
    if(!rows.length)throw Error('Missing history')
    for(const row of rows){
      if(row.seq!==cursor+1||row.seq>high)throw Error('Invalid history sequence')
      cursor=row.seq
    }
    yield (first?'':',')+rows.map(row=>JSON.stringify(row)).join(',')
    first=false
  }
  yield ']}'
}
