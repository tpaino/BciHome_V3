import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  Home,
  List,
  Plus,
  Search,
  Sparkles,
  Star,
  Trees,
  X,
} from 'lucide-react';
import { HousingArchetype, MainTab, PreferenceImportance } from '../../types/app';
import { IdealHomeScene } from '../archetype/IdealHomeScene';
import { BciLogo } from '../common/BciLogo';
import {
  BciWavesHeaderBand,
  HogarIdealIcon,
  HomeMarketIcon,
  MiAhorroIcon,
  ResumenIcon,
} from '../common/BciNavIcons';
import { PiggyBankProgress } from '../savings/PiggyBankProgress';

interface DesignSystemPageProps {
  onBackToApp: () => void;
}

interface ColorTokenDef {
  name: string;
  cssVar?: string;
  fallbackHex: string;
  usage: string;
  lightSurface?: boolean;
}

const COLOR_GROUPS: ReadonlyArray<{
  title: string;
  description: string;
  tokens: readonly ColorTokenDef[];
}> = [
  {
    title: 'Colores de Estado e Importancia',
    description:
      'Codificación semántica del sistema de prioridades por toques (Descartar, Opcional, Ideal).',
    tokens: [
      {
        name: 'Ideal (Naranjo BciHome)',
        cssVar: '--orange-normal',
        fallbackHex: '#FF8133',
        usage: '3 toques · Prioridad máxima (100/100) y acento de marca',
      },
      {
        name: 'Opcional (Azul BciHome)',
        cssVar: '--blue-normal',
        fallbackHex: '#2772CC',
        usage: '2 toques · Preferencia deseable (70–75/100) y enlaces',
      },
      {
        name: 'Descartar (Rojo BciHome)',
        cssVar: '--red-normal',
        fallbackHex: '#ED0C19',
        usage: '1 toque · Exclusión (1/100), Me Gusta y alertas críticas',
      },
      {
        name: 'Ideal oscuro (Hover / Borde)',
        cssVar: '--orange-dark',
        fallbackHex: '#C8500A',
        usage: 'Bordes de tarjetas Ideal y texto de contraste sobre naranja suave',
      },
    ],
  },
  {
    title: 'Acciones y Acentos Institucionales',
    description:
      'Colores de conversión principal, progreso financiero y foco accesible WCAG.',
    tokens: [
      {
        name: 'Verde Primario',
        cssVar: '--green-normal',
        fallbackHex: '#28A745',
        usage: 'CTA principal, progreso del pie y compatibilidad alta',
      },
      {
        name: 'Verde Hover / Oscuro',
        cssVar: '--green-dark',
        fallbackHex: '#1E6B30',
        usage: 'Hover de CTA (#28652B en botón Imprevistos) y texto sobre verde suave',
      },
      {
        name: 'Amarillo Foco / Ondas',
        cssVar: '--yellow-normal',
        fallbackHex: '#FFE300',
        usage: 'Anillo de foco accesible (:focus-visible) y ondas Bci',
        lightSurface: true,
      },
      {
        name: 'Verde Suave',
        cssVar: '--green-20',
        fallbackHex: '#E3F4E6',
        usage: 'Fondos de confirmación, tab activa Desktop y meta cumplida',
        lightSurface: true,
      },
    ],
  },
  {
    title: 'Superficies y Neutros',
    description:
      'Jerarquía de contraste nítido entre fondo de página, tarjetas blancas, bordes y tipografía.',
    tokens: [
      {
        name: 'Fondo de Página',
        cssVar: '--surface-page',
        fallbackHex: '#EDF1F5',
        usage: 'Lienzo base de todas las vistas principales',
        lightSurface: true,
      },
      {
        name: 'Superficie Tarjeta',
        cssVar: '--white-normal',
        fallbackHex: '#FFFFFF',
        usage: 'Tarjetas elevadas, modales, header y barra de navegación',
        lightSurface: true,
      },
      {
        name: 'Borde Estándar',
        cssVar: '--border-card',
        fallbackHex: '#CBD5E1',
        usage: 'Contorno 1px de tarjetas, separadores e inputs en reposo',
        lightSurface: true,
      },
      {
        name: 'Texto Principal',
        cssVar: '--gray-dark',
        fallbackHex: '#1E293B',
        usage: 'Títulos, montos principales y etiquetas primarias (slate-800)',
      },
      {
        name: 'Texto Secundario',
        cssVar: '--gray-semidark',
        fallbackHex: '#455A64',
        usage: 'Subtítulos, descripciones y métricas complementarias',
      },
      {
        name: 'Pizarra Gráfica / Oscuro',
        fallbackHex: '#37474F',
        usage: 'Trazos de detalle en ilustraciones y controles de alto contraste',
      },
      {
        name: 'Pizarra Contorno SVG',
        fallbackHex: '#546E7A',
        usage: 'Contorno de alcancía Paso3-0 y postes del Simulador de Hogar',
      },
      {
        name: 'Neutro / Placeholder',
        cssVar: '--gray-normal',
        fallbackHex: '#64748B',
        usage: 'Placeholders de campos y elementos inactivos',
      },
    ],
  },
];

const TYPOGRAPHY_LEVELS: ReadonlyArray<{
  name: string;
  sizePx: string;
  lineHeight: string;
  weight: string;
  cssClass: string;
  cssVar: string;
  sample: string;
  note?: string;
}> = [
  {
    name: 'Título Grande',
    sizePx: '34px',
    lineHeight: '1.15',
    weight: '700 (Bold)',
    cssClass: '.bci-title-lg',
    cssVar: '--text-title-lg',
    sample: 'Tu primera vivienda comienza aquí · 50%',
  },
  {
    name: 'Título Sección',
    sizePx: '28px',
    lineHeight: '1.20',
    weight: '700 (Bold)',
    cssClass: '.bci-title-section',
    cssVar: '--text-title-section',
    sample: '¿Qué hogar buscas? · Mi ahorro · Detalle',
  },
  {
    name: 'Subtítulo',
    sizePx: '21px',
    lineHeight: '1.25',
    weight: '600 (SemiBold)',
    cssClass: '.bci-subtitle',
    cssVar: '--text-subtitle',
    sample: 'Edificio Parque Araucano · Desglose de compatibilidad',
  },
  {
    name: 'Texto Principal y Botones',
    sizePx: '17px',
    lineHeight: '1.40',
    weight: '400 / 700',
    cssClass: '.bci-body',
    cssVar: '--text-body',
    sample: 'Define tu meta mensual de ahorro en UF y CLP para proyectar tu pie.',
  },
  {
    name: 'Texto Secundario',
    sizePx: '15px',
    lineHeight: '1.40',
    weight: '400 / 600',
    cssClass: '.bci-secondary',
    cssVar: '--text-secondary',
    sample: 'Prioriza tus comunas y características con 1, 2 o 3 toques.',
  },
  {
    name: 'Notas al Pie',
    sizePx: '13px',
    lineHeight: '1.35',
    weight: '400 / 600',
    cssClass: '.bci-footnote',
    cssVar: '--text-footnote',
    sample: 'Referencial a 30 años (80% financiado) · Simulación demostrativa BciHome.',
  },
  {
    name: 'Etiquetas Mínimas',
    sizePx: '12px',
    lineHeight: '1.25',
    weight: '600 / 700',
    cssClass: '.bci-micro',
    cssVar: '--text-micro',
    sample: 'Piso mínimo absoluto de accesibilidad · 94% compatible · Pie 20%',
    note: 'Piso mínimo de accesibilidad',
  },
];

const QUICK_NAV_LINKS = [
  { href: '#colores', label: '1. Colores' },
  { href: '#tipografia', label: '2. Tipografía' },
  { href: '#controles', label: '3. Botones e Inputs' },
  { href: '#superficies', label: '4. Superficies y Acordeones' },
  { href: '#componentes', label: '5. Componentes BciHome' },
] as const;

const SAMPLE_SCENE_ARCHETYPE: HousingArchetype = {
  propertyType: 'casa',
  region: 'Región Metropolitana',
  communes: ['Las Condes', 'Lo Barnechea'],
  bedrooms: 3,
  bathrooms: 2,
  isSaved: true,
  tags: [
    { id: 'ds-tipo-casa', label: 'Casa', category: 'tipo', priority: 'ideal' },
    { id: 'ds-u1', label: 'Las Condes', category: 'ubicacion', priority: 'ideal' },
    { id: 'ds-e1', label: 'Vista a la cordillera', category: 'exterior', priority: 'ideal' },
    { id: 'ds-e2', label: 'Buena luz natural / orientación norte', category: 'exterior', priority: 'ideal' },
    { id: 'ds-e3', label: 'Eficiencia energética / paneles solares', category: 'exterior', priority: 'ideal' },
    { id: 'ds-e4', label: 'Terraza o balcón', category: 'exterior', priority: 'opcional' },
    { id: 'ds-e5', label: 'Parques y áreas verdes', category: 'conectividad', priority: 'ideal' },
    { id: 'ds-e6', label: 'Cerca del metro', category: 'conectividad', priority: 'ideal' },
    { id: 'ds-e7', label: 'Estacionamiento propio', category: 'conectividad', priority: 'opcional' },
    { id: 'ds-e8', label: 'Piscina', category: 'exterior', priority: 'ideal' },
    { id: 'ds-e9', label: 'Cafés y vida de barrio', category: 'conectividad', priority: 'opcional' },
    { id: 'ds-e10', label: 'Pet-friendly / mascotas', category: 'exterior', priority: 'ideal' },
  ],
};

function cycleDemoState(current: PreferenceImportance): PreferenceImportance {
  if (current === 'none') return 'descartar';
  if (current === 'descartar') return 'opcional';
  if (current === 'opcional') return 'ideal';
  return 'none';
}

export const DesignSystemPage: React.FC<DesignSystemPageProps> = ({
  onBackToApp,
}) => {
  const [resolvedVars, setResolvedVars] = useState<Record<string, string>>({});
  const [demoSearch, setDemoSearch] = useState('');
  const [interactiveChipState, setInteractiveChipState] =
    useState<PreferenceImportance>('ideal');
  const [activePreviewTab, setActivePreviewTab] =
    useState<MainTab>('mi-casa');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const styles = window.getComputedStyle(document.documentElement);
    const map: Record<string, string> = {};
    for (const group of COLOR_GROUPS) {
      for (const token of group.tokens) {
        if (token.cssVar) {
          const val = styles.getPropertyValue(token.cssVar).trim();
          if (val) map[token.cssVar] = val.toUpperCase();
        }
      }
    }
    setResolvedVars(map);
  }, []);

  const navPreviewItems = useMemo(
    () => [
      {
        id: 'mi-casa' as MainTab,
        label: 'Hogar ideal',
        icon: (active: boolean) => (
          <HogarIdealIcon className="w-6 h-6" strokeWidth={active ? 2.1 : 1.65} />
        ),
      },
      {
        id: 'ahorro' as MainTab,
        label: 'Mi ahorro',
        icon: (active: boolean) => (
          <MiAhorroIcon
            className="w-[26px] h-[25px]"
            strokeWidth={active ? 2.1 : 1.65}
          />
        ),
      },
      {
        id: 'homemarket' as MainTab,
        label: 'HomeMarket',
        icon: (active: boolean) => (
          <HomeMarketIcon className="w-6 h-6" strokeWidth={active ? 2.1 : 1.65} />
        ),
      },
      {
        id: 'inicio' as MainTab,
        label: 'Detalle',
        icon: (active: boolean) => (
          <ResumenIcon className="w-7 h-6" strokeWidth={active ? 1.85 : 1.45} />
        ),
      },
    ],
    []
  );

  const interactiveLabel =
    interactiveChipState === 'descartar'
      ? 'Descartar'
      : interactiveChipState === 'opcional'
      ? 'Opcional'
      : interactiveChipState === 'ideal'
      ? 'Ideal'
      : 'Neutro';

  const interactiveChipClasses =
    interactiveChipState === 'descartar'
      ? 'bg-[var(--red-normal)] border-[var(--red-dark)] text-white'
      : interactiveChipState === 'opcional'
      ? 'bg-[var(--blue-normal)] border-[var(--blue-dark)] text-white'
      : interactiveChipState === 'ideal'
      ? 'bg-[var(--orange-normal)] border-[var(--orange-dark)] text-white'
      : 'bg-white border-[var(--border-card)] text-[var(--gray-dark)]';

  return (
    <div className="h-dvh w-full overflow-y-auto bg-[#EDF1F5] text-[var(--gray-dark)]">
      {/* ==================== HEADER FIJO BCIHOME + ÍNDICE RÁPIDO ==================== */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#CBD5E1] shadow-2xs">
        <BciWavesHeaderBand className="h-[24px]" />

        <div className="max-w-5xl mx-auto px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BciLogo size="md" />
            <span className="px-2.5 py-1 rounded-full bg-[#EDF1F5] border border-[#CBD5E1] bci-micro font-bold text-[var(--gray-dark)] whitespace-nowrap">
              Sistema de Diseño · UI Kit
            </span>
          </div>

          <button
            type="button"
            onClick={onBackToApp}
            className="min-h-[40px] px-4 rounded-full bg-[#EDF1F5] hover:bg-white border border-[#CBD5E1] bci-footnote font-bold text-[var(--gray-dark)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Volver a la app</span>
          </button>
        </div>

        {/* Barra de enlaces ancla */}
        <nav
          aria-label="Secciones del Sistema de Diseño"
          className="border-t border-[#EDF1F5] bg-white/95"
        >
          <div className="max-w-5xl mx-auto px-6 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
            {QUICK_NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="shrink-0 px-3 py-1.5 rounded-full bg-[#EDF1F5] hover:bg-[var(--green-20)] hover:text-[var(--green-dark)] bci-micro font-bold text-[var(--gray-dark)] transition-colors no-underline"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      </header>

      {/* ==================== CONTENIDO PRINCIPAL ==================== */}
      <main className="max-w-5xl mx-auto px-6 py-8 bg-[#EDF1F5] min-h-screen">
        {/* Encabezado introductorio */}
        <div className="mb-8 space-y-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[var(--orange-20)] border border-[var(--orange-normal)] bci-micro font-extrabold text-[var(--orange-dark)]">
            BciHome · Guía Visual y de Componentes
          </span>
          <h1 className="bci-title-lg text-[var(--gray-dark)]">
            Sistema de Diseño BciHome
          </h1>
          <p className="bci-body text-[var(--gray-semidark)] max-w-3xl">
            Referencia aislada de tokens de color, escala tipográfica{' '}
            <strong className="text-[var(--gray-dark)]">Overpass</strong>,
            controles de prioridad por toques, superficies y componentes gráficos
            reales de la aplicación.
          </p>
        </div>

        {/* ==================== 1. PALETA DE COLORES ==================== */}
        <section
          id="colores"
          aria-labelledby="ds-colores-heading"
          className="scroll-mt-36 bg-white border border-[#CBD5E1] rounded-2xl p-6 mb-8 shadow-sm space-y-6"
        >
          <div className="space-y-1 border-b border-[#EDF1F5] pb-4">
            <h2
              id="ds-colores-heading"
              className="bci-title-section text-[var(--gray-dark)]"
            >
              1. Paleta de Colores
            </h2>
            <p className="bci-secondary text-[var(--gray-semidark)]">
              Tokens leídos directamente desde <code>:root</code> en{' '}
              <code>src/index.css</code>.
            </p>
          </div>

          <div className="space-y-6">
            {COLOR_GROUPS.map((group) => (
              <div key={group.title} className="space-y-3">
                <div>
                  <h3 className="bci-subtitle text-[var(--gray-dark)]">
                    {group.title}
                  </h3>
                  <p className="bci-footnote text-[var(--gray-semidark)]">
                    {group.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {group.tokens.map((token) => {
                    const hexValue =
                      (token.cssVar && resolvedVars[token.cssVar]) ||
                      token.fallbackHex;
                    const bgValue = token.cssVar
                      ? `var(${token.cssVar})`
                      : token.fallbackHex;

                    return (
                      <div
                        key={`${group.title}-${token.name}`}
                        className="rounded-2xl border border-[#CBD5E1] bg-white overflow-hidden flex flex-col"
                      >
                        <div
                          className={`h-16 w-full ${
                            token.lightSurface
                              ? 'border-b border-[#CBD5E1]'
                              : ''
                          }`}
                          style={{ backgroundColor: bgValue }}
                          aria-hidden="true"
                        />
                        <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                          <div>
                            <p className="bci-footnote font-bold text-[var(--gray-dark)] leading-snug">
                              {token.name}
                            </p>
                            <p className="bci-micro text-[var(--gray-semidark)] mt-0.5 leading-snug">
                              {token.usage}
                            </p>
                          </div>
                          <div className="pt-2 mt-1 border-t border-[#EDF1F5] flex items-center justify-between gap-2">
                            <code className="bci-micro font-bold text-[var(--blue-dark)] truncate">
                              {token.cssVar ?? 'HEX directo'}
                            </code>
                            <code className="bci-micro font-extrabold text-[var(--gray-dark)] shrink-0">
                              {hexValue}
                            </code>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== 2. ESCALA TIPOGRÁFICA ==================== */}
        <section
          id="tipografia"
          aria-labelledby="ds-tipografia-heading"
          className="scroll-mt-36 bg-white border border-[#CBD5E1] rounded-2xl p-6 mb-8 shadow-sm space-y-5"
        >
          <div className="space-y-1 border-b border-[#EDF1F5] pb-4">
            <h2
              id="ds-tipografia-heading"
              className="bci-title-section text-[var(--gray-dark)]"
            >
              2. Escala Tipográfica (Overpass)
            </h2>
            <p className="bci-secondary text-[var(--gray-semidark)]">
              7 niveles obligatorios de <code>34px</code> a <code>12px</code>{' '}
              con piso mínimo estricto de accesibilidad.
            </p>
          </div>

          <div className="divide-y divide-[#EDF1F5]">
            {TYPOGRAPHY_LEVELS.map((level) => (
              <div
                key={level.cssClass}
                className="py-4 first:pt-1 last:pb-1 grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-6 items-baseline"
              >
                <div className="md:col-span-4 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="bci-footnote font-extrabold text-[var(--gray-dark)]">
                      {level.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#EDF1F5] border border-[#CBD5E1] bci-micro font-bold text-[var(--gray-dark)]">
                      {level.sizePx}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 bci-micro text-[var(--gray-semidark)]">
                    <code className="font-bold text-[var(--blue-dark)]">
                      {level.cssClass}
                    </code>
                    <span>·</span>
                    <span>LH {level.lineHeight}</span>
                    <span>·</span>
                    <span>{level.weight}</span>
                  </div>
                  {level.note && (
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[var(--orange-20)] text-[var(--orange-dark)] bci-micro font-bold">
                      {level.note}
                    </span>
                  )}
                </div>

                <div className="md:col-span-8 min-w-0">
                  <p
                    className={`${level.cssClass.replace('.', '')} text-[var(--gray-dark)] m-0 break-words`}
                  >
                    {level.sample}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ==================== 3. BOTONES, CONTROLES DE IMPORTANCIA E INPUTS ==================== */}
        <section
          id="controles"
          aria-labelledby="ds-controles-heading"
          className="scroll-mt-36 bg-white border border-[#CBD5E1] rounded-2xl p-6 mb-8 shadow-sm space-y-7"
        >
          <div className="space-y-1 border-b border-[#EDF1F5] pb-4">
            <h2
              id="ds-controles-heading"
              className="bci-title-section text-[var(--gray-dark)]"
            >
              3. Botones, Controles de Importancia e Inputs
            </h2>
            <p className="bci-secondary text-[var(--gray-semidark)]">
              Estados reales de interacción con objetivos táctiles accesibles
              (&ge; 44px–50px).
            </p>
          </div>

          {/* 3.1 Botones píldora y navegación circular */}
          <div className="space-y-3">
            <h3 className="bci-subtitle text-[var(--gray-dark)]">
              Botones píldora y navegación de pasos
            </h3>
            <div className="flex flex-wrap items-center gap-3 p-4 rounded-2xl bg-[#EDF1F5] border border-[#CBD5E1]">
              <button type="button" className="bci-btn-primary px-6">
                <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                <span>Depositar a mi ahorro</span>
              </button>

              <button
                type="button"
                className="min-h-[50px] rounded-full px-6 py-3 bg-[#FF8133] hover:bg-[#E06B22] active:bg-[#C8500A] text-white bci-body font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
              >
                <span aria-hidden="true">±</span>
                <span>Imprevistos del mes</span>
              </button>

              <button type="button" className="bci-btn-secondary px-5">
                <span>Ver historial</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <button type="button" className="bci-btn-login px-5">
                <span>Establecer como mi meta</span>
              </button>

              <button
                type="button"
                disabled
                className="bci-btn-primary px-6"
              >
                <span>Deshabilitado</span>
              </button>
            </div>

            {/* Botones circulares de navegación de pasos */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <span className="bci-footnote font-bold text-[var(--gray-semidark)]">
                Navegación circular de pasos:
              </span>
              <div className="inline-flex items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Paso anterior de ejemplo"
                  className="w-11 h-11 rounded-full bg-white border border-[#CBD5E1] text-[var(--gray-dark)] hover:border-[var(--green-normal)] hover:bg-[var(--green-20)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
                <span className="w-10 h-10 rounded-full bg-[var(--green-normal)] text-white bci-footnote font-extrabold inline-flex items-center justify-center">
                  <Check className="w-4 h-4 stroke-[2.8]" aria-hidden="true" />
                </span>
                <span className="w-10 h-10 rounded-full bg-[var(--orange-normal)] text-white bci-footnote font-extrabold inline-flex items-center justify-center ring-4 ring-[var(--orange-20)]">
                  2
                </span>
                <span className="w-10 h-10 rounded-full bg-white border border-[#CBD5E1] text-[var(--gray-semidark)] bci-footnote font-bold inline-flex items-center justify-center">
                  3
                </span>
                <button
                  type="button"
                  aria-label="Paso siguiente de ejemplo"
                  className="w-11 h-11 rounded-full bg-[var(--green-normal)] hover:bg-[var(--green-dark)] text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* 3.2 Sistema de 3 toques / importancia (Tarjetas + Píldoras con X) */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="bci-subtitle text-[var(--gray-dark)]">
                Sistema de 3 toques e importancia
              </h3>
              <span className="bci-micro font-bold text-[var(--gray-semidark)]">
                1 toque Descartar · 2 toques Opcional · 3 toques Ideal · 4.º Neutro
              </span>
            </div>

            {/* Formato Tarjeta */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="min-h-[82px] rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 border bci-card text-[var(--gray-dark)]">
                <Building2 className="w-7 h-7 shrink-0 stroke-[1.75]" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block text-[16px] font-bold leading-tight">
                    Neutro
                  </span>
                  <span className="block bci-micro text-[var(--gray-semidark)] mt-0.5">
                    0 toques · Peso 35/100
                  </span>
                </div>
              </div>

              <div className="min-h-[82px] rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 border bci-card-descartar">
                <X className="w-7 h-7 shrink-0 stroke-[2.4]" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block text-[16px] font-bold leading-tight">
                    Descartar
                  </span>
                  <span className="block bci-micro text-white mt-0.5">
                    1 toque · Peso 1/100
                  </span>
                </div>
              </div>

              <div className="min-h-[82px] rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 border bci-card-opcional">
                <List className="w-7 h-7 shrink-0 stroke-[2.1]" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block text-[16px] font-bold leading-tight">
                    Opcional
                  </span>
                  <span className="block bci-micro text-white mt-0.5">
                    2 toques · Peso 70–75/100
                  </span>
                </div>
              </div>

              <div className="min-h-[82px] rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 border bci-card-ideal">
                <Home className="w-7 h-7 shrink-0 stroke-[1.9]" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block text-[16px] font-bold leading-tight">
                    Ideal
                  </span>
                  <span className="block bci-micro text-white mt-0.5">
                    3 toques · Peso 100/100
                  </span>
                </div>
              </div>
            </div>

            {/* Formato Píldora con botón × + píldora interactiva */}
            <div className="p-4 rounded-2xl bg-[#EDF1F5] border border-[#CBD5E1] flex flex-wrap items-center gap-2.5">
              {/* Descartar pill */}
              <div className="h-[36px] inline-flex items-center rounded-full border bg-[var(--red-normal)] border-[var(--red-dark)] text-white overflow-hidden shadow-2xs">
                <span className="pl-3 pr-1.5 bci-micro font-bold inline-flex items-center gap-1">
                  <X className="w-3.5 h-3.5 stroke-[2.6]" aria-hidden="true" />
                  <span>Santiago Centro · Descartar</span>
                </span>
                <button
                  type="button"
                  aria-label="Quitar ejemplo Descartar"
                  className="h-full pr-2.5 pl-1 hover:opacity-75 inline-flex items-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Opcional pill */}
              <div className="h-[36px] inline-flex items-center rounded-full border bg-[var(--blue-normal)] border-[var(--blue-dark)] text-white overflow-hidden shadow-2xs">
                <span className="pl-3 pr-1.5 bci-micro font-bold inline-flex items-center gap-1">
                  <List className="w-3.5 h-3.5 stroke-[2.4]" aria-hidden="true" />
                  <span>Providencia · Opcional</span>
                </span>
                <button
                  type="button"
                  aria-label="Quitar ejemplo Opcional"
                  className="h-full pr-2.5 pl-1 hover:opacity-75 inline-flex items-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Ideal pill */}
              <div className="h-[36px] inline-flex items-center rounded-full border bg-[var(--orange-normal)] border-[var(--orange-dark)] text-white overflow-hidden shadow-2xs">
                <span className="pl-3 pr-1.5 bci-micro font-bold inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-white stroke-white" aria-hidden="true" />
                  <span>Las Condes · Ideal</span>
                </span>
                <button
                  type="button"
                  aria-label="Quitar ejemplo Ideal"
                  className="h-full pr-2.5 pl-1 hover:opacity-75 inline-flex items-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Neutro pill */}
              <span className="h-[36px] px-3.5 inline-flex items-center rounded-full border bg-white border-[#CBD5E1] text-[var(--gray-dark)] bci-micro font-bold">
                Ñuñoa · Neutro
              </span>

              {/* Demostración interactiva */}
              <button
                type="button"
                onClick={() =>
                  setInteractiveChipState((prev) => cycleDemoState(prev))
                }
                className={`h-[36px] px-3.5 inline-flex items-center gap-1.5 rounded-full border bci-micro font-bold transition-colors cursor-pointer ${interactiveChipClasses}`}
              >
                <span>Pruébame (clic): {interactiveLabel}</span>
              </button>
            </div>
          </div>

          {/* 3.3 Inputs de búsqueda y foco institucional */}
          <div className="space-y-3">
            <h3 className="bci-subtitle text-[var(--gray-dark)]">
              Inputs de búsqueda y foco institucional
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="ds-search-default"
                  className="block bci-footnote font-bold text-[var(--gray-dark)]"
                >
                  Buscador interactivo (con ícono de lupa)
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[var(--gray-neutral)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="ds-search-default"
                    type="search"
                    value={demoSearch}
                    onChange={(e) => setDemoSearch(e.target.value)}
                    placeholder="Buscar comuna, barrio o preferencia..."
                    className="w-full h-[46px] pl-10 pr-4 rounded-full bg-white border-[2.5px] border-[var(--blue-20)] text-sm text-[var(--gray-dark)] placeholder:text-[var(--gray-normal)] focus:outline-none focus:border-[var(--blue-normal)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ds-input-focus-demo"
                  className="block bci-footnote font-bold text-[var(--gray-dark)]"
                >
                  Input estándar con estado de foco institucional (#2772CC + #FFE300)
                </label>
                <input
                  id="ds-input-focus-demo"
                  type="text"
                  defaultValue="$600.000 CLP"
                  className="bci-input"
                  style={{
                    borderColor: 'var(--blue-normal)',
                    boxShadow:
                      '0 0 0 1px var(--blue-normal), 0 0 0 3px var(--yellow-normal)',
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 4. SUPERFICIES, TARJETAS Y ACORDEONES ==================== */}
        <section
          id="superficies"
          aria-labelledby="ds-superficies-heading"
          className="scroll-mt-36 bg-white border border-[#CBD5E1] rounded-2xl p-6 mb-8 shadow-sm space-y-6"
        >
          <div className="space-y-1 border-b border-[#EDF1F5] pb-4">
            <h2
              id="ds-superficies-heading"
              className="bci-title-section text-[var(--gray-dark)]"
            >
              4. Superficies, Tarjetas y Acordeones
            </h2>
            <p className="bci-secondary text-[var(--gray-semidark)]">
              Contraste limpio entre superficie base (<code>#EDF1F5</code>),
              tarjetas (<code>#FFFFFF</code> con borde <code>#CBD5E1</code>),
              acordeones nativos y badges de afinidad.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Tarjeta estándar sobre fondo #EDF1F5 */}
            <div className="rounded-2xl bg-[#EDF1F5] border border-[#CBD5E1] p-5 space-y-3">
              <span className="bci-micro font-bold uppercase tracking-wide text-[var(--gray-semidark)] block">
                Tarjeta estándar sobre #EDF1F5
              </span>
              <article className="bci-card rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 bci-footnote font-bold text-[var(--gray-dark)]">
                    <Trees
                      className="w-4 h-4 text-[var(--green-normal)]"
                      aria-hidden="true"
                    />
                    <span>Meta estimada de pie (20%)</span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--green-20)] text-[var(--green-dark)] border border-[var(--green-normal)] bci-micro font-bold">
                    En curso
                  </span>
                </div>
                <p className="bci-subtitle font-extrabold text-[var(--gray-dark)]">
                  900 UF · $36.000.000
                </p>
                <p className="bci-footnote text-[var(--gray-semidark)]">
                  Fondo <code>#FFFFFF</code>, borde <code>1px solid #CBD5E1</code>{' '}
                  y sombra sutil <code>--shadow-card</code>.
                </p>
              </article>

              {/* Badges de compatibilidad Match Score */}
              <div className="pt-1 space-y-2">
                <span className="bci-micro font-bold uppercase tracking-wide text-[var(--gray-semidark)] block">
                  Badges de Compatibilidad (Match Score)
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--green-normal)] border border-[var(--green-dark)] text-white bci-micro font-extrabold">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>94% compatible</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--orange-normal)] border border-[var(--orange-dark)] text-white bci-micro font-extrabold">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>68% compatible</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--red-normal)] border border-[var(--red-dark)] text-white bci-micro font-extrabold">
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>16% · Criterio descartado</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Acordeón desplegable funcional */}
            <div className="rounded-2xl bg-[#EDF1F5] border border-[#CBD5E1] p-5 space-y-3">
              <span className="bci-micro font-bold uppercase tracking-wide text-[var(--gray-semidark)] block">
                Acordeón nativo funcional (&lt;details class=&quot;bci-disclosure&quot;&gt;)
              </span>

              <details className="bci-disclosure bci-card rounded-2xl" open>
                <summary className="min-h-[50px] px-4 py-2.5 flex items-center justify-between gap-2 bci-secondary font-bold text-[var(--gray-dark)] select-none">
                  <span className="flex items-center gap-2 min-w-0">
                    <ChevronDown
                      className="bci-disclosure-chevron w-4 h-4 text-[var(--gray-dark)] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">Conectividad y Transporte</span>
                  </span>
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[var(--green-normal)] text-white bci-micro font-bold">
                    2
                  </span>
                </summary>
                <div className="px-4 pb-4 pt-3 border-t border-[#CBD5E1] flex flex-wrap gap-2">
                  <span className="px-3 py-1.5 rounded-full bg-[var(--orange-normal)] text-white bci-footnote font-bold">
                    Cerca del metro
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-[var(--blue-normal)] text-white bci-footnote font-bold">
                    Ciclovía cercana
                  </span>
                  <span className="px-3 py-1.5 rounded-full bg-white border border-[#CBD5E1] text-[var(--gray-dark)] bci-footnote font-bold">
                    Estacionamiento propio
                  </span>
                </div>
              </details>

              <details className="bci-disclosure bci-card rounded-2xl">
                <summary className="min-h-[50px] px-4 py-2.5 flex items-center justify-between gap-2 bci-secondary font-bold text-[var(--gray-dark)] select-none">
                  <span className="flex items-center gap-2 min-w-0">
                    <ChevronDown
                      className="bci-disclosure-chevron w-4 h-4 text-[var(--gray-dark)] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">Exterior y Espacios Comunes</span>
                  </span>
                  <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#EDF1F5] border border-[#CBD5E1] text-[var(--gray-dark)] bci-micro font-bold">
                    0
                  </span>
                </summary>
                <div className="px-4 pb-4 pt-3 border-t border-[#CBD5E1] bci-footnote text-[var(--gray-semidark)]">
                  Haz clic en el encabezado para contraer o expandir con transición
                  suave.
                </div>
              </details>
            </div>
          </div>
        </section>

        {/* ==================== 5. COMPONENTES GRÁFICOS Y NAVEGACIÓN DE BCIHOME ==================== */}
        <section
          id="componentes"
          aria-labelledby="ds-componentes-heading"
          className="scroll-mt-36 bg-white border border-[#CBD5E1] rounded-2xl p-6 mb-8 shadow-sm space-y-7"
        >
          <div className="space-y-1 border-b border-[#EDF1F5] pb-4">
            <h2
              id="ds-componentes-heading"
              className="bci-title-section text-[var(--gray-dark)]"
            >
              5. Componentes Gráficos y Navegación de BciHome
            </h2>
            <p className="bci-secondary text-[var(--gray-semidark)]">
              Renderización en vivo de los componentes propios del producto en
              contenedores aislados.
            </p>
          </div>

          {/* 5.1 Barra de navegación de 4 pestañas */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="bci-subtitle text-[var(--gray-dark)]">
                Barra de navegación (4 pestañas)
              </h3>
              <span className="bci-micro font-semibold text-[var(--gray-semidark)]">
                Haz clic en una pestaña para previsualizar el estado activo
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
              {/* Versión móvil (393px) */}
              <div className="lg:col-span-5 rounded-2xl bg-[#EDF1F5] border border-[#CBD5E1] p-4 space-y-2">
                <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
                  Vista móvil (Bottom Nav 393px)
                </span>
                <div className="max-w-[393px] mx-auto bg-white rounded-2xl border border-[#CBD5E1] px-2 pt-1 pb-2 overflow-hidden shadow-2xs">
                  <ul
                    role="list"
                    className="grid grid-cols-4 gap-1 m-0 p-0 list-none"
                  >
                    {navPreviewItems.map((item) => {
                      const isActive = activePreviewTab === item.id;
                      return (
                        <li key={`mob-${item.id}`} className="relative">
                          <button
                            type="button"
                            onClick={() => setActivePreviewTab(item.id)}
                            className={`w-full min-h-[62px] rounded-xl flex flex-col items-center justify-center gap-0.5 relative transition-colors cursor-pointer ${
                              isActive
                                ? 'text-[var(--green-dark)] font-bold'
                                : 'text-[var(--gray-semidark)] hover:bg-[#EDF1F5] font-medium'
                            }`}
                          >
                            {isActive && (
                              <span
                                aria-hidden="true"
                                className="absolute -top-1 inset-x-3 h-[3px] bg-[var(--green-normal)] rounded-full"
                              />
                            )}
                            <span className="w-7 h-7 flex items-center justify-center">
                              {item.icon(isActive)}
                            </span>
                            <span className="text-[12px] leading-[1.2] whitespace-nowrap">
                              {item.label}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              {/* Versión Web Desktop */}
              <div className="lg:col-span-7 rounded-2xl bg-[#EDF1F5] border border-[#CBD5E1] p-4 space-y-2">
                <span className="bci-micro font-bold text-[var(--gray-semidark)] block">
                  Vista Web Desktop (Header Nav)
                </span>
                <div className="bg-white rounded-2xl border border-[#CBD5E1] p-3 flex flex-wrap items-center justify-center gap-1.5 shadow-2xs">
                  {navPreviewItems.map((item) => {
                    const isActive = activePreviewTab === item.id;
                    return (
                      <button
                        key={`web-${item.id}`}
                        type="button"
                        onClick={() => setActivePreviewTab(item.id)}
                        className={`min-h-[44px] px-4 py-2 rounded-full inline-flex items-center gap-2 bci-secondary transition-all cursor-pointer ${
                          isActive
                            ? 'bg-[var(--green-20)] text-[var(--green-dark)] font-extrabold border border-[var(--green-normal)]'
                            : 'text-[var(--gray-semidark)] hover:text-[var(--gray-dark)] hover:bg-[#EDF1F5] font-semibold border border-transparent'
                        }`}
                      >
                        <span className="w-5 h-5 flex items-center justify-center shrink-0">
                          {item.icon(isActive)}
                        </span>
                        <span className="whitespace-nowrap">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* 5.2 Escenario geométrico IdealHomeScene + 5.3 Alcancía PiggyBankProgress al 50% */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* IdealHomeScene */}
            <div className="lg:col-span-7 rounded-2xl bg-[#EDF1F5] border border-[#CBD5E1] p-5 flex flex-col justify-between gap-3">
              <div>
                <h3 className="bci-subtitle text-[var(--gray-dark)]">
                  Simulador de Hogar (<code>IdealHomeScene</code>)
                </h3>
                <p className="bci-footnote text-[var(--gray-semidark)] mt-0.5">
                  Lienzo panorámico <code>460×186</code> con 5 zonas
                  anti-colisión (Casa Ideal + 10 extras activos entre Ideal 100%
                  y Opcional 45%).
                </p>
              </div>

              <div className="rounded-2xl overflow-hidden border border-[#CBD5E1] bg-white shadow-2xs">
                <IdealHomeScene
                  archetype={SAMPLE_SCENE_ARCHETYPE}
                  className="!h-[200px]"
                />
              </div>
            </div>

            {/* PiggyBankProgress al 50% */}
            <div className="lg:col-span-5 rounded-2xl bg-[#EDF1F5] border border-[#CBD5E1] p-5 flex flex-col items-center justify-between text-center gap-2">
              <div className="w-full text-left">
                <h3 className="bci-subtitle text-[var(--gray-dark)]">
                  Alcancía Digital (<code>PiggyBankProgress</code>)
                </h3>
                <p className="bci-footnote text-[var(--gray-semidark)] mt-0.5">
                  Progreso al <strong>50%</strong> sin tarjeta blanca detrás,
                  con marcas <code>25%</code>, <code>50% (#FF8133)</code> y{' '}
                  <code>75%</code>.
                </p>
              </div>

              <div className="py-1 w-full flex flex-col items-center">
                <PiggyBankProgress progress={50} unlockThresholdPercent={85} />
                <p className="bci-title-lg text-[var(--green-normal)] leading-none mt-1">
                  50%
                </p>
                <p className="bci-footnote font-semibold text-[var(--gray-semidark)] mt-1">
                  450 UF / $18.000.000 CLP
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
