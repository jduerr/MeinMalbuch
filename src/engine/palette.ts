import type { Ink, Material, Settings } from './document';

export const colors = {
  plain: [
    ['Erdbeere', '#EF4054'], ['Orange', '#FF8A32'], ['Sonnengelb', '#FFD639'], ['Limette', '#ADDC42'],
    ['Grasgrün', '#35AD67'], ['Türkis', '#16BDB4'], ['Himmelblau', '#60C6FF'], ['Ozean', '#3565DA'],
    ['Violett', '#8854D8'], ['Pink', '#F54B9A'], ['Rosa', '#FFABCF'], ['Pfirsich', '#FFCAA0'],
    ['Braun', '#915B3D'], ['Grau', '#94A0AF'], ['Schwarz', '#242536'], ['Weiß', '#FFFFFF'],
  ],
  glitter: [
    ['Gold', '#E9A61D'], ['Roségold', '#D98471'], ['Rubin', '#C92353'], ['Feenpink', '#E03AAB'],
    ['Amethyst', '#8546CD'], ['Saphir', '#275BD1'], ['Lagune', '#029EAB'], ['Silber', '#A7B4CA'],
  ],
} as const;

export function paletteInk(material: Material, index: number): Ink {
  return { material, color: colors[material][index][1], seed: 42017 + index * 127 };
}

export function selectedInk(settings: Settings) {
  if (settings.rainbow) return { material: 'rainbow', color: '#f14b71', seed: 0 } as const;
  return paletteInk(settings.material, settings[settings.material]);
}
