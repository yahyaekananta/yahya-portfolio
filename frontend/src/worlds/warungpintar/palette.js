// Binding palette from the Warung Pintar Round 1 brief. Yellow = digital; amber = light.
export const PAL = {
  bg: '#05070F', top: '#1F2433', side: '#171B27', rim: '#2A3042', lane: '#121522', walk: '#514C49',
  kiosk: '#2A3044', roof: '#232838', trim: '#353C52', wood: '#7A5233', warehouse: '#2B3145', warehouseRoof: '#252B3D', door: '#5A4332',
  yellow: '#FFC727', glow: '#FFD66B', shop: '#FFA94D', lamp: '#FFE2A8', low: '#F28C28',
  teal: '#3F7F6B', terra: '#A9483D', blue: '#2E5B86', cream: '#E8DCC2',
  goods: ['#B07A4A', '#C99263', '#3C6E9E', '#E6DCC6', '#5E8A4E', '#C98A3A'],
  crate: '#9A6638', crateDark: '#6B4426', bag: '#C9A57A', leaf: '#4E7A45', pot: '#8A5A3C',
  van: '#CFC8BA', band: '#9C968B', glass: '#1A2233', tyre: '#23262E', bike: '#2B2F3A', panel: '#DCD3C2',
  peci: '#16171C', brown: '#6E4A33', indigo: '#2F3A5C', sarong: '#4A3F5C', redApron: '#A23F35', brownApron: '#6A4A33', dark: '#2E3340',
  grey: '#7D828C', shirt: '#E9E1D0', navy: '#233049', jacket: '#2F8C8C', olive: '#5E6B3A', hijab: '#5E6F8C', hijabBrown: '#8C6A4F',
  helmet: '#F2B630', helmetNavy: '#26314D', backpack: '#7A5235', skin: ['#E2AE84','#D29A6C','#C0865A','#A56A42','#7E4C2C'], hair: '#B9B4AC',
};
export const TIERS = {
  high: { dpr: 2, shadows: true, shadowMap: 2048, bloom: true, lights: 6 },
  medium: { dpr: 1.5, shadows: false, shadowMap: 1024, bloom: false, lights: 2 },
  low: { dpr: 1, shadows: false, shadowMap: 512, bloom: false, lights: 0 },
};
