export type SizeCode = 'PP' | 'P' | 'M' | 'G' | 'GG' | 'XGG';

export const SIZE_ORDER: SizeCode[] = ['PP', 'P', 'M', 'G', 'GG', 'XGG'];

export interface BrandMediaAsset {
  id: 'logo-a' | 'logo-b' | 'logo-c';
  primarySrc: string;
  fallbackSrc: string;
  alt: string;
}

export const BRAND_ASSETS: Record<'logoA' | 'logoB' | 'logoC', BrandMediaAsset> = {
  logoA: {
    id: 'logo-a',
    primarySrc: 'https://i.postimg.cc/445mmmSd/Post-2-Lucas-(8).png',
    fallbackSrc: '/assets/brand/logo-a.png',
    alt: 'Monograma AS — Camada de fundo interativa',
  },
  logoB: {
    id: 'logo-b',
    primarySrc: 'https://i.postimg.cc/J0V6vRXz/Post-2-Lucas-(10).png',
    fallbackSrc: '/assets/brand/logo-b.png',
    alt: 'Composição editorial Alve’s Street — Primeiro plano',
  },
  logoC: {
    id: 'logo-c',
    primarySrc: 'https://i.postimg.cc/8kHjjj0C/Post-2-Lucas-(9).png',
    fallbackSrc: '/assets/brand/logo-c.png',
    alt: "Alve's Street",
  },
};

export interface ProductSpecsDemo {
  fabricComposition: string;
  fabricTreatment: string;
  fit: string;
  collarType: string;
  washingInstructions: string[];
  stockNote: string;
}

export interface SizeMeasurementRow {
  size: SizeCode;
  chestCm: string;
  lengthCm: string;
  shoulderCm: string;
  sleeveCm: string;
}

export interface GarmentProduct {
  id: string;
  slug: string;
  indexLabel: string;
  name: string;
  colorName: string;
  colorSwatch: string;
  price: number;
  description: string;
  modelImage: string;
  modelFallback: string;
  isolatedImage: string;
  isolatedFallback: string;
  sizeAvailability: Record<SizeCode, boolean>;
  specs: ProductSpecsDemo;
  measurements: SizeMeasurementRow[];
}

const ALL_SIZES_AVAILABLE: Record<SizeCode, boolean> = {
  PP: true,
  P: true,
  M: true,
  G: true,
  GG: true,
  XGG: true,
};

const SHARED_MEASUREMENTS: SizeMeasurementRow[] = [
  { size: 'PP', chestCm: '55 cm', lengthCm: '70 cm', shoulderCm: '52 cm', sleeveCm: '22 cm' },
  { size: 'P', chestCm: '58 cm', lengthCm: '72 cm', shoulderCm: '54 cm', sleeveCm: '23 cm' },
  { size: 'M', chestCm: '61 cm', lengthCm: '75 cm', shoulderCm: '56 cm', sleeveCm: '24 cm' },
  { size: 'G', chestCm: '64 cm', lengthCm: '78 cm', shoulderCm: '58 cm', sleeveCm: '25 cm' },
  { size: 'GG', chestCm: '67 cm', lengthCm: '81 cm', shoulderCm: '60 cm', sleeveCm: '26 cm' },
  { size: 'XGG', chestCm: '70 cm', lengthCm: '83 cm', shoulderCm: '62 cm', sleeveCm: '27 cm' },
];

export const INITIAL_PRODUCTS: GarmentProduct[] = [
  {
    id: 'camiseta-branca',
    slug: 'camiseta-branca',
    indexLabel: '01',
    name: 'Camiseta Oversized',
    colorName: 'Branca',
    colorSwatch: '#F5F5F5',
    price: 219.0,
    description:
      'Camiseta confeccionada em Malha PV Premium com tratamento antipilling, gola canelada 2.1 e modelagem oversized com ombro caído.',
    modelImage: '/assets/products/modelo-branca.png',
    modelFallback: 'https://i.postimg.cc/cLDRYFkk/Modelo-camisa-branca.png',
    isolatedImage: '/assets/products/camisa-branca.png',
    isolatedFallback: 'https://i.postimg.cc/t4r3PBvm/Camisa-branca.png',
    sizeAvailability: { ...ALL_SIZES_AVAILABLE },
    specs: {
      fabricComposition: 'Malha PV Premium',
      fabricTreatment: 'Antipilling',
      fit: 'Oversized com ombro caído',
      collarType: 'Gola Canelada 2.1',
      washingInstructions: [
        'Lavar à mão ou em ciclo suave até 30 °C',
        'Secar à sombra na horizontal',
        'Não passar ferro diretamente sobre a estampa',
      ],
      stockNote: 'Produção sob encomenda por grade de tamanho',
    },
    measurements: SHARED_MEASUREMENTS,
  },
  {
    id: 'camiseta-marrom',
    slug: 'camiseta-marrom',
    indexLabel: '02',
    name: 'Camiseta Oversized',
    colorName: 'Marrom',
    colorSwatch: '#4A3124',
    price: 219.0,
    description:
      'Camiseta confeccionada em Malha PV Premium com tratamento antipilling, gola canelada 2.1 e modelagem oversized com ombro caído.',
    modelImage: '/assets/products/modelo-marrom.png',
    modelFallback: 'https://i.postimg.cc/9frGBysP/Modelo-camisa-marrom.png',
    isolatedImage: '/assets/products/camisa-marrom.png',
    isolatedFallback: 'https://i.postimg.cc/TPprcnBJ/Camisa-marrom.png',
    sizeAvailability: { ...ALL_SIZES_AVAILABLE },
    specs: {
      fabricComposition: 'Malha PV Premium',
      fabricTreatment: 'Antipilling',
      fit: 'Oversized com ombro caído',
      collarType: 'Gola Canelada 2.1',
      washingInstructions: [
        'Lavar do avesso em água fria',
        'Secar à sombra para preservar a tonalidade',
        'Não utilizar alvejantes ou secadora',
      ],
      stockNote: 'Produção sob encomenda por grade de tamanho',
    },
    measurements: SHARED_MEASUREMENTS,
  },
  {
    id: 'camiseta-preta',
    slug: 'camiseta-preta',
    indexLabel: '03',
    name: 'Camiseta Oversized',
    colorName: 'Preta',
    colorSwatch: '#161616',
    price: 219.0,
    description:
      'Camiseta confeccionada em Malha PV Premium com tratamento antipilling, gola canelada 2.1 e modelagem oversized com ombro caído.',
    modelImage: '/assets/products/modelo-preta.png',
    modelFallback: 'https://i.postimg.cc/L8ytfxQC/Modelo-camisa-preta.png',
    isolatedImage: '/assets/products/camisa-preta.png',
    isolatedFallback: 'https://i.postimg.cc/CKzj4b9H/Camisa-preta.png',
    sizeAvailability: { ...ALL_SIZES_AVAILABLE },
    specs: {
      fabricComposition: 'Malha PV Premium',
      fabricTreatment: 'Antipilling',
      fit: 'Oversized com ombro caído',
      collarType: 'Gola Canelada 2.1',
      washingInstructions: [
        'Lavar separadamente em ciclo delicado',
        'Secar naturalmente à sombra',
        'Passar pelo avesso em temperatura baixa',
      ],
      stockNote: 'Produção sob encomenda por grade de tamanho',
    },
    measurements: SHARED_MEASUREMENTS,
  },
];

export function formatCurrencyBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}
