/** Art-direction palette from docs/VISUAL_GUIDE.md plus supporting tints. */
export const C = {
  sky: '#77C7F2', skyTop: '#2f95e0', haze: '#cfeefc',
  stone: '#E6CE9C', stoneLight: '#fbe2bd', stoneWarm: '#dfa67c', stoneRose: '#cf9a78', stoneDark: '#a9785c', rock: '#a87f70', rockDeep: '#6d5a78',
  ink: '#173044', teal: '#23C7B1', tealBright: '#5ff5e2', amber: '#F6B749', violet: '#8D72DA', violetLight: '#c3a6ff', white: '#F8F9FC',
  grass: '#7cc04b', grassLight: '#b4dc5a', leaf: '#4f9d3f', leafDark: '#2f7540', leafSun: '#c4de54', trunk: '#8b5a3c',
  bloom: '#c987ea', bloomPink: '#f08fd0', bloomYellow: '#ffd34d',
} as const;
export const outfitColours = {
  explorer: { jacket: '#178f8a', trim: '#F6B749', hood: '#F6B749', trousers: '#4a4350', boots: '#F6B749', shirt: '#2fb7a6', hair: '#5a3322', pack: '#e9e3d6', band: '#F6B749' },
  skyScout: { jacket: '#f4efe2', trim: '#23C7B1', hood: '#3fc5e0', trousers: '#8a7a66', boots: '#e9f4f7', shirt: '#77C7F2', hair: '#5a3322', pack: '#38a9c9', band: '#23C7B1' },
  riftRanger: { jacket: '#6a4fc0', trim: '#c3a6ff', hood: '#d89a4a', trousers: '#33304a', boots: '#8D72DA', shirt: '#4c3a8f', hair: '#5a3322', pack: '#2c3350', band: '#c3a6ff' },
} as const;
export type OutfitColours = { [K in keyof (typeof outfitColours)['explorer']]: string };
