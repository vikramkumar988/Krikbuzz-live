export const kinds=['fire','love','wow','nervous'] as const
export type Reaction=typeof kinds[number]
export type Crowd={cycleId:number; revision:number; counts:Record<Reaction,number>}
export type Vote=Crowd & {mine:Reaction|null}

// A snapshot request can finish after a newer socket update.
export function mergeCrowd(current:Crowd|null,next:Crowd,cycle:number):Crowd|null {
  if(next.cycleId!==cycle)return current?.cycleId===cycle?current:null
  return current?.cycleId===cycle&&current.revision>=next.revision?current:next
}
