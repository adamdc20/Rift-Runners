/** Art-direction palette from docs/VISUAL_GUIDE.md: sunlit stone against violet shade, slate for anything built to run on. */
export const C = {
  sky: '#5fb4ee', skyTop: '#1c5fc4', haze: '#bcd6ee',
  stone: '#dcb68c', stoneLight: '#f3dcb4', stoneWarm: '#b98470', stoneRose: '#a8707a', stoneDark: '#7d5668', rock: '#80606e', rockDeep: '#40395e',
  slate: '#5a6b88', slateDark: '#333f58',
  ink: '#0e1626', teal: '#17b8a6', tealBright: '#5ff5e2', amber: '#ffb52e', violet: '#8D72DA', violetLight: '#c3a6ff', white: '#F8F9FC',
  grass: '#5fae4c', grassLight: '#9fd455', leaf: '#3f9a52', leafDark: '#1f6650', leafSun: '#b4dc4e', trunk: '#7a4c40',
  bloom: '#c377ee', bloomPink: '#ff7fb0', bloomYellow: '#ffd34d',
} as const;
export const outfitColours = {
  explorer: { jacket: '#12a59c', jacket2: '#0c6f78', trim: '#ffb52e', trim2: '#d97a17', hood: '#ffb52e', trousers: '#4d6390', trousers2: '#374a73', boots: '#c9803a', boots2: '#7c4522', shirt: '#eef2f0', hair: '#4a2a1c', hair2: '#2a1712', streak: '#ffc45c', pack: '#eef2f0', lens: '#ffcf5a' },
  skyScout: { jacket: '#e9eef2', jacket2: '#9fb4c4', trim: '#23C7B1', trim2: '#11847a', hood: '#ff6b4a', trousers: '#3f6a94', trousers2: '#2f5076', boots: '#eef2f4', boots2: '#8fa3b3', shirt: '#2f9fd8', hair: '#4a2a1c', hair2: '#2a1712', streak: '#7fe8dc', pack: '#2f9fd8', lens: '#7ff5ea' },
  riftRanger: { jacket: '#4a35a8', jacket2: '#2b1f6b', trim: '#c3a6ff', trim2: '#7d5bd8', hood: '#ff9d3c', trousers: '#3b3a66', trousers2: '#2a2950', boots: '#6a4fc0', boots2: '#33256e', shirt: '#c3a6ff', hair: '#4a2a1c', hair2: '#2a1712', streak: '#c3a6ff', pack: '#1c2138', lens: '#d8c4ff' },
} as const;
export type OutfitColours = { [K in keyof (typeof outfitColours)['explorer']]: string };
