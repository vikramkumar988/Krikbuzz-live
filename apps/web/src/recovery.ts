// A recovery may itself be interrupted. Keep the original live cursor until
// the recap through the server's replay boundary has been loaded.
export function beginRecovery(original:number|undefined, contiguous:number):number {
  return original ?? contiguous
}
export function recoveryRange(original:number|undefined, high:number) {
  return original!==undefined && high>original ? {from:original+1,to:high} : null
}
