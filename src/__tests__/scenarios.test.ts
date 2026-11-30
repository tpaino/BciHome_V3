import { describe, expect, it } from 'vitest';
import {
  computePreferencesSignature,
  DEFAULT_PERSISTED_STATE,
  INITIAL_ARCHETYPE,
  migratePersistedArchetype,
} from '../context/AppContext';
import { MOCK_PROPERTIES } from '../data/mockProperties';
import { processUserChatMessage } from '../utils/chatbotEngine';
import {
  assessMonthlySavingsGoal,
  calculateDistanceKm,
  COMMUNE_COORDS,
  computeFinancialMetrics,
  calculateArchetypeEstimatedUF,
  canRequestBciEvaluationForProperty,
  cyclePreferenceImportance,
  cyclePropertyTypeInTags,
  filterAndScoreProperties,
  formatDurationYearsMonths,
  getRoomDistanceScore,
  hasIdealPropertyType,
  IMPORTANCE_SCORE_MAP,
  shouldTriggerUnlockCelebrationOnDeposit,
  syncArchetypeFromTags,
} from '../utils/financialEngine';
import {
  CHILE_LOCATIONS,
  findChileLocationByName,
  getLocationAveragePriceUF,
  MAP_EXPLORE_LOCATIONS,
  NEARBY_LOCATIONS_SIMULATED,
  searchChileLocations,
  UDD_SAN_CARLOS_COORDS,
} from '../data/chileLocations';
import {
  ENVIRONMENT_SERVICES_TAGS,
  EXTERIOR_COMMON_TAGS,
  INTERIOR_HOME_TAGS,
  LIFESTYLE_SECURITY_TAGS,
  STEP3_PREFERENCE_CATEGORIES,
  TRANSPORT_CONNECTIVITY_TAGS,
} from '../data/preferenceVocabulary';
import {
  computeSceneSlotPlacements,
  isGraphablePreference,
  SCENE_VIEWBOX,
} from '../components/archetype/IdealHomeScene';
import { computePiggyFillTopY } from '../components/savings/PiggyBankProgress';
import { groupSavingsMovementsByMonth } from '../components/savings/DepositHistoryModal';

describe('RoadHome + HomeMarket — Validación de los 9 Escenarios Obligatorios', () => {
  // Arquetipo de referencia (Depto 2D/2B en Ñuñoa) para escenarios financieros
  const BASE_NUNOA_DEPTO = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
    { id: 'tipo-departamento', label: 'Departamento', category: 'tipo', priority: 'ideal' },
    { id: 'ubicacion-región-metropolitana', label: 'Región Metropolitana', category: 'ubicacion', priority: 'ideal' },
    { id: 'ubicacion-ñuñoa', label: 'Ñuñoa', category: 'ubicacion', priority: 'ideal' },
    { id: 'interior-2-dormitorios', label: '2 dormitorios', category: 'interior', priority: 'ideal' },
    { id: 'interior-2-baños', label: '2 baños', category: 'interior', priority: 'ideal' },
  ]);

  it('Escenario 1: Crear arquetipo mediante etiquetas (Depto en Ñuñoa, 2D, 2B ideal) y verificar escenario financiero base', () => {
    const metrics = computeFinancialMetrics({
      baseMonthlyIncome: 2500000,
      baseMonthlyExpenses: 1600000,
      baseMonthlySavingCapacity: 600000,
      initialSavings: 18000000,
      deposits: [],
      events: [],
      archetype: BASE_NUNOA_DEPTO,
    });

    expect(metrics.propertyEstimatedPriceUF).toBe(4500);
    expect(metrics.downPaymentTargetUF).toBe(900);
    expect(metrics.downPaymentTargetCLP).toBe(36000000);
    expect(metrics.currentSavings).toBe(18000000);
    expect(metrics.savingsProgress).toBe(50);
    expect(metrics.remainingAmount).toBe(18000000);
    expect(metrics.estimatedMonthsRemaining).toBe(30);
    expect(metrics.isHomeMarketUnlocked).toBe(false);

    const compatible = filterAndScoreProperties(
      BASE_NUNOA_DEPTO,
      metrics.currentSavings
    );
    expect(compatible.length).toBe(MOCK_PROPERTIES.length);
    // Las propiedades mejor puntuadas deben ser Departamentos en Ñuñoa
    const topMatches = compatible.slice(0, 3);
    expect(
      topMatches.every((c) => c.property.propertyType === 'departamento')
    ).toBe(true);
    expect(topMatches.every((c) => c.property.commune === 'Ñuñoa')).toBe(true);
    expect(topMatches[0].matchBreakdown.length).toBeGreaterThan(0);
  });

  it('Escenario 2: Crear arquetipo mediante conversación (Casa en La Florida, 3 dormitorios, patio opcional)', () => {
    const turn = processUserChatMessage(
      'Quiero vivir en una casa en La Florida de 3 dormitorios y que el patio sea preferible',
      {
        ...INITIAL_ARCHETYPE,
        tags: [],
      }
    );

    expect(turn.updatedArchetype.propertyType).toBe('casa');
    expect(turn.updatedArchetype.communes).toContain('La Florida');
    expect(turn.updatedArchetype.bedrooms).toBe(3);

    const patioTag = turn.updatedArchetype.tags.find(
      (t) => t.label === 'Patio'
    );
    expect(patioTag).toBeDefined();
    expect(patioTag?.priority).toBe('opcional');
  });

  it('Escenario 3: Simular un depósito de $500.000 actualiza ahorro, progreso, monto pendiente y meses', () => {
    const metrics = computeFinancialMetrics({
      baseMonthlyIncome: 2500000,
      baseMonthlyExpenses: 1600000,
      baseMonthlySavingCapacity: 600000,
      initialSavings: 18000000,
      deposits: [
        {
          id: 'dep-test-1',
          amountCLP: 500000,
          dateLabel: 'Hoy',
          note: 'Depósito simulado',
        },
      ],
      events: [],
      archetype: BASE_NUNOA_DEPTO,
    });

    expect(metrics.currentSavings).toBe(18500000);
    expect(metrics.remainingAmount).toBe(17500000);
    expect(metrics.savingsProgress).toBe(51.4);
    expect(metrics.estimatedMonthsRemaining).toBe(30);
  });

  it('Escenario 4: Simular un aumento de sueldo de $300.000 aumenta capacidad de ahorro y disminuye el tiempo estimado', () => {
    const metrics = computeFinancialMetrics({
      baseMonthlyIncome: 2500000,
      baseMonthlyExpenses: 1600000,
      baseMonthlySavingCapacity: 600000,
      initialSavings: 18000000,
      deposits: [],
      events: [
        {
          id: 'evt-sueldo',
          title: 'Me aumentaron el sueldo',
          category: 'positive',
          type: 'income',
          frequency: 'recurring',
          amountCLP: 300000,
          effectiveMonthOffset: 0,
          dateLabel: 'Inmediato',
          createdAt: 'Hoy',
        },
      ],
      archetype: BASE_NUNOA_DEPTO,
    });

    expect(metrics.monthlySavingCapacity).toBe(900000);
    expect(metrics.estimatedMonthsRemaining).toBe(20);
  });

  it('Escenario 5: Simular un gasto inesperado ($500.000 hoy) y un gasto futuro ($800.000 en diciembre) adapta la ruta', () => {
    const immediateExpenseMetrics = computeFinancialMetrics({
      baseMonthlyIncome: 2500000,
      baseMonthlyExpenses: 1600000,
      baseMonthlySavingCapacity: 600000,
      initialSavings: 18000000,
      deposits: [],
      events: [
        {
          id: 'evt-gasto',
          title: 'Tuve un gasto inesperado',
          category: 'negative',
          type: 'expense',
          frequency: 'once',
          amountCLP: 500000,
          effectiveMonthOffset: 0,
          dateLabel: 'Inmediato',
          createdAt: 'Hoy',
        },
      ],
      archetype: BASE_NUNOA_DEPTO,
    });

    expect(immediateExpenseMetrics.currentSavings).toBe(17500000);
    expect(immediateExpenseMetrics.remainingAmount).toBe(18500000);
    expect(immediateExpenseMetrics.estimatedMonthsRemaining).toBe(31);

    // Gasto futuro no descuenta el saldo de hoy pero sí ajusta la proyección de meses
    const futureExpenseMetrics = computeFinancialMetrics({
      baseMonthlyIncome: 2500000,
      baseMonthlyExpenses: 1600000,
      baseMonthlySavingCapacity: 600000,
      initialSavings: 18000000,
      deposits: [],
      events: [
        {
          id: 'evt-futuro',
          title: 'Tendré un gasto futuro',
          category: 'negative',
          type: 'expense',
          frequency: 'once',
          amountCLP: 800000,
          effectiveMonthOffset: 2,
          dateLabel: 'En diciembre',
          createdAt: 'Hoy',
        },
      ],
      archetype: BASE_NUNOA_DEPTO,
    });

    expect(futureExpenseMetrics.currentSavings).toBe(18000000);
    expect(futureExpenseMetrics.futureOneTimeNetAdjustmentCLP).toBe(800000);
    expect(futureExpenseMetrics.estimatedMonthsRemaining).toBe(32);
  });

  it('Escenario 6: Modificar el arquetipo de Departamento en Ñuñoa a Casa en La Florida conserva el ahorro y filtra solo casas', () => {
    const newArchetype = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
      {
        id: 't1',
        label: 'Casa',
        category: 'tipo',
        priority: 'indispensable',
      },
      {
        id: 't2',
        label: 'La Florida',
        category: 'ubicacion',
        priority: 'indispensable',
      },
      {
        id: 't3',
        label: '3 dormitorios',
        category: 'interior',
        priority: 'indispensable',
      },
    ]);

    const metrics = computeFinancialMetrics({
      baseMonthlyIncome: 2500000,
      baseMonthlyExpenses: 1600000,
      baseMonthlySavingCapacity: 600000,
      initialSavings: 18000000,
      deposits: [],
      events: [],
      archetype: newArchetype,
    });

    expect(metrics.currentSavings).toBe(18000000);
    expect(metrics.propertyEstimatedPriceUF).not.toBe(4500);

    const compatible = filterAndScoreProperties(
      newArchetype,
      metrics.currentSavings
    );
    expect(compatible.length).toBe(MOCK_PROPERTIES.length);
    // Las propiedades mejor rankeadas deben ser casas en La Florida
    expect(
      compatible.slice(0, 3).every((c) => c.property.propertyType === 'casa')
    ).toBe(true);
  });

  it('Escenario 7, 8 y 9: Desbloquear HomeMarket con depósitos, evaluar los 3 estados financieros y cambiar propiedad meta', () => {
    const unlockedMetrics = computeFinancialMetrics({
      baseMonthlyIncome: 2500000,
      baseMonthlyExpenses: 1600000,
      baseMonthlySavingCapacity: 600000,
      initialSavings: 18000000,
      deposits: [
        {
          id: 'dep-unlock',
          amountCLP: 12600000,
          dateLabel: 'Hoy',
          note: 'Depósito para alcanzar 85%',
        },
      ],
      events: [],
      archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
    });

    expect(unlockedMetrics.currentSavings).toBe(30600000);
    expect(unlockedMetrics.savingsProgress).toBe(85);
    expect(unlockedMetrics.isHomeMarketUnlocked).toBe(true);

    const feed = filterAndScoreProperties(
      BASE_NUNOA_DEPTO,
      unlockedMetrics.currentSavings
    );

    // Debe haber una propiedad con pie cubierto (ej. Depto en Ñuñoa elegible FOGAES)
    const availableProp = feed.find((p) => p.financialStatus === 'available');
    expect(availableProp).toBeDefined();

    // Debe haber una propiedad de mayor valor (> 5.000 UF) que actualiza la meta al seleccionarla
    const higherProp = MOCK_PROPERTIES.find(
      (p) => p.propertyType === 'departamento' && p.priceUF >= 5000
    )!;
    expect(higherProp).toBeDefined();
    const updatedGoalMetrics = computeFinancialMetrics({
      baseMonthlyIncome: 2500000,
      baseMonthlyExpenses: 1600000,
      baseMonthlySavingCapacity: 600000,
      initialSavings: 18000000,
      deposits: [],
      events: [],
      archetype: {
        ...BASE_NUNOA_DEPTO,
        targetPropertyId: higherProp.id,
        targetPropertyTitle: higherProp.title,
        customEstimatedPriceUF: higherProp.priceUF,
        isSaved: true,
      },
    });

    const expectedPieUF = Math.round(higherProp.priceUF * 0.2);
    expect(updatedGoalMetrics.propertyEstimatedPriceUF).toBe(higherProp.priceUF);
    expect(updatedGoalMetrics.downPaymentTargetUF).toBe(expectedPieUF);
    expect(updatedGoalMetrics.downPaymentTargetCLP).toBe(expectedPieUF * 40000);
  });

  describe('Nuevos tests de UX: Máquina de estados, Desbloqueo único y Persistencia segura', () => {
    it('Evalúa correctamente los 4 estados de la máquina de próximo paso (A, B, C, D)', async () => {
      const { determineUserFlowStep } = await import('../utils/userFlowEngine');

      // Estado A: Sin casa guardada
      const stepA = determineUserFlowStep({
        archetype: { ...INITIAL_ARCHETYPE, isSaved: false },
        savingsProgress: 50,
        isHomeMarketUnlocked: false,
        hasVisitedExplore: false,
      });
      expect(stepA.state).toBe('A');
      expect(stepA.stepNumber).toBe(1);
      expect(stepA.targetTab).toBe('mi-casa');

      // Estado B: Casa guardada, ahorrando para el pie (< 85%)
      const stepB = determineUserFlowStep({
        archetype: { ...INITIAL_ARCHETYPE, isSaved: true },
        savingsProgress: 60,
        isHomeMarketUnlocked: false,
        hasVisitedExplore: false,
      });
      expect(stepB.state).toBe('B');
      expect(stepB.stepNumber).toBe(2);
      expect(stepB.targetTab).toBe('ahorro');

      // Estado C: Desbloqueado pero aún no ha visitado Explorar
      const stepC = determineUserFlowStep({
        archetype: { ...INITIAL_ARCHETYPE, isSaved: true },
        savingsProgress: 85,
        isHomeMarketUnlocked: true,
        hasVisitedExplore: false,
      });
      expect(stepC.state).toBe('C');
      expect(stepC.stepNumber).toBe(3);
      expect(stepC.targetTab).toBe('homemarket');

      // Estado D: 100% de la meta alcanzada
      const stepD = determineUserFlowStep({
        archetype: { ...INITIAL_ARCHETYPE, isSaved: true },
        savingsProgress: 100,
        isHomeMarketUnlocked: true,
        hasVisitedExplore: true,
      });
      expect(stepD.state).toBe('D');
      expect(stepD.stepNumber).toBe(3);
      expect(stepD.targetTab).toBe('homemarket');
    });

    it('Lectura segura de estados antiguos de localStorage sin las nuevas banderas', () => {
      // Simula un JSON antiguo de localStorage que no tenía hasSeenUnlockCelebration ni hasVisitedExplore
      const oldSerializedState = JSON.stringify({
        isBciConnected: true,
        baseMonthlyIncome: 2500000,
        initialSavings: 18000000,
        archetype: {
          propertyType: 'departamento',
          communes: ['Ñuñoa'],
          isSaved: true,
        },
      });

      const parsed = JSON.parse(oldSerializedState);
      const safeHasSeenUnlock = Boolean(parsed.hasSeenUnlockCelebration);
      const safeHasVisitedExplore = Boolean(parsed.hasVisitedExplore);

      expect(safeHasSeenUnlock).toBe(false);
      expect(safeHasVisitedExplore).toBe(false);
    });

    it('Transición de desbloqueo: se activa tanto por umbral del 85% como por propiedad compatible con pie cubierto', () => {
      // Caso 1: Por 85% de avance
      const metrics85 = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 30600000, // 85% de $36.000.000
        deposits: [],
        events: [],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
      });
      expect(metrics85.isHomeMarketUnlocked).toBe(true);
      expect(metrics85.unlockReason).toBe('progress_85');

      // Caso 2: Por propiedad compatible con pie cubierto (aunque el progreso general sea < 85%)
      // Si el pie general es alto pero hay una propiedad compatible de menor valor cuyo pie está cubierto
      const metricsCovered = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 30400000, // Cubre los $30.400.000 de Plaza Sucre (3.800 UF)
        deposits: [],
        events: [],
        archetype: {
          ...BASE_NUNOA_DEPTO,
          customEstimatedPriceUF: 5000, // Meta general de 5.000 UF -> Pie $40.000.000 (30.4M = 76% < 85%)
          isSaved: true,
        },
      });
      expect(metricsCovered.savingsProgress).toBeLessThan(85);
      expect(metricsCovered.isHomeMarketUnlocked).toBe(true);
      expect(metricsCovered.unlockReason).toBe('compatible_property_covered');
    });
  });

  describe('Etapa 2: Sistema Opcional/Ideal/Descartar, decaimiento dorms/baños, unicidad Ideal y migración', () => {
    it('Valida la escala exacta 1 / 35 / 70 / 100 del motor de compatibilidad', () => {
      expect(IMPORTANCE_SCORE_MAP.descartar).toBe(1);
      expect(IMPORTANCE_SCORE_MAP.none).toBe(35);
      expect(IMPORTANCE_SCORE_MAP.opcional).toBe(70);
      expect(IMPORTANCE_SCORE_MAP.ideal).toBe(100);

      const propNunoaDepto = MOCK_PROPERTIES.find(
        (p) => p.propertyType === 'departamento' && p.commune === 'Ñuñoa'
      )!;
      const propFloridaCasa = MOCK_PROPERTIES.find(
        (p) => p.propertyType === 'casa' && p.commune === 'La Florida'
      )!;

      // Arquetipo con Depto Ideal, Ñuñoa Ideal, Casa Opcional, La Florida Descartar
      const arch = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't-depto', label: 'Departamento', category: 'tipo', priority: 'ideal' },
        { id: 't-casa', label: 'Casa', category: 'tipo', priority: 'opcional' },
        { id: 'u-nunoa', label: 'Ñuñoa', category: 'ubicacion', priority: 'ideal' },
        { id: 'u-florida', label: 'La Florida', category: 'ubicacion', priority: 'descartar' },
      ]);

      const scored = filterAndScoreProperties(arch, 18000000, 40000, [
        propNunoaDepto,
        propFloridaCasa,
      ]);

      const deptoRes = scored.find((s) => s.property.id === propNunoaDepto.id)!;
      const casaRes = scored.find((s) => s.property.id === propFloridaCasa.id)!;

      expect(deptoRes.matchScore).toBe(100);
      expect(casaRes.matchScore).toBeLessThanOrEqual(18);
      expect(scored[0].property.id).toBe(propNunoaDepto.id);
      expect(scored[scored.length - 1].property.id).toBe(propFloridaCasa.id);
      expect(
        casaRes.matchBreakdown.some(
          (b) => b.importance === 'descartar' && b.matched && b.impact === 'negative'
        )
      ).toBe(true);
    });

    it('Valida decaimiento progresivo por distancia en dormitorios y baños', () => {
      expect(getRoomDistanceScore(2, 2)).toBe(100);
      expect(getRoomDistanceScore(3, 2)).toBe(75);
      expect(getRoomDistanceScore(1, 2)).toBe(75);
      expect(getRoomDistanceScore(4, 2)).toBe(45);
      expect(getRoomDistanceScore(5, 2)).toBe(15);

      const baseProp = MOCK_PROPERTIES[0];
      const propExact = { ...baseProp, id: 'p-exact', propertyType: 'departamento' as const, commune: 'Ñuñoa', bedrooms: 2, bathrooms: 2 };
      const propDiff1 = { ...baseProp, id: 'p-diff1', propertyType: 'departamento' as const, commune: 'Ñuñoa', bedrooms: 3, bathrooms: 2 };
      const propDiff2 = { ...baseProp, id: 'p-diff2', propertyType: 'departamento' as const, commune: 'Ñuñoa', bedrooms: 4, bathrooms: 2 };

      const arch = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't1', label: 'Departamento', category: 'tipo', priority: 'ideal' },
        { id: 'u1', label: 'Ñuñoa', category: 'ubicacion', priority: 'ideal' },
        { id: 'b1', label: '2 dormitorios', category: 'interior', priority: 'ideal' },
        { id: 'ba1', label: '2 baños', category: 'interior', priority: 'ideal' },
      ]);

      const scored = filterAndScoreProperties(arch, 18000000, 40000, [
        propDiff2,
        propDiff1,
        propExact,
      ]);

      expect(scored.map((s) => s.property.id)).toEqual([
        'p-exact',
        'p-diff1',
        'p-diff2',
      ]);
      expect(scored[0].matchScore).toBeGreaterThan(scored[1].matchScore);
      expect(scored[1].matchScore).toBeGreaterThan(scored[2].matchScore);
    });

    it('Valida el ciclo ascendente (1=Descartar, 2=Opcional, 3=Ideal, 4=none) y unicidad de vivienda Ideal', () => {
      // Progresión directa del ciclo de 4 estados
      expect(cyclePreferenceImportance('none')).toBe('descartar');
      expect(cyclePreferenceImportance('descartar')).toBe('opcional');
      expect(cyclePreferenceImportance('opcional')).toBe('ideal');
      expect(cyclePreferenceImportance('ideal')).toBe('none');

      // 1 toque Depto -> descartar; 2 toques -> opcional; 3 toques -> ideal
      let tags = cyclePropertyTypeInTags([], 'departamento');
      expect(tags.find((t) => t.id === 'tipo-departamento')?.priority).toBe('descartar');
      tags = cyclePropertyTypeInTags(tags, 'departamento');
      expect(tags.find((t) => t.id === 'tipo-departamento')?.priority).toBe('opcional');
      tags = cyclePropertyTypeInTags(tags, 'departamento');
      expect(tags.find((t) => t.id === 'tipo-departamento')?.priority).toBe('ideal');

      // 1 toque Casa -> descartar (Depto sigue ideal)
      tags = cyclePropertyTypeInTags(tags, 'casa');
      expect(tags.find((t) => t.id === 'tipo-casa')?.priority).toBe('descartar');
      expect(tags.find((t) => t.id === 'tipo-departamento')?.priority).toBe('ideal');

      // 2 toques Casa -> opcional (Depto sigue ideal)
      tags = cyclePropertyTypeInTags(tags, 'casa');
      expect(tags.find((t) => t.id === 'tipo-casa')?.priority).toBe('opcional');
      expect(tags.find((t) => t.id === 'tipo-departamento')?.priority).toBe('ideal');

      // 3 toques Casa -> ideal (Depto baja automáticamente a opcional)
      tags = cyclePropertyTypeInTags(tags, 'casa');
      expect(tags.find((t) => t.id === 'tipo-casa')?.priority).toBe('ideal');
      expect(tags.find((t) => t.id === 'tipo-departamento')?.priority).toBe('opcional');

      // 4 toques Casa -> none (se elimina)
      tags = cyclePropertyTypeInTags(tags, 'casa');
      expect(tags.find((t) => t.id === 'tipo-casa')).toBeUndefined();
    });

    it('Descartar ordena las propiedades descartadas al final sin devolver nunca 0 resultados', () => {
      // Incluso si se descartan todos los tipos presentes, nunca devuelve 0 resultados
      const archAllDiscarded = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't1', label: 'Departamento', category: 'tipo', priority: 'descartar' },
        { id: 't2', label: 'Casa', category: 'tipo', priority: 'descartar' },
        { id: 't3', label: 'Parcela', category: 'tipo', priority: 'descartar' },
        { id: 't4', label: 'Terreno vacío', category: 'tipo', priority: 'descartar' },
      ]);

      const allResults = filterAndScoreProperties(archAllDiscarded, 18000000);
      expect(allResults.length).toBe(MOCK_PROPERTIES.length);
      expect(allResults.every((r) => r.matchScore <= 18)).toBe(true);

      // Si solo se descarta Departamento y se prioriza Casa, todos los Deptos quedan al final
      const archDiscardDepto = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't1', label: 'Casa', category: 'tipo', priority: 'ideal' },
        { id: 't2', label: 'Departamento', category: 'tipo', priority: 'descartar' },
      ]);
      const ranked = filterAndScoreProperties(archDiscardDepto, 18000000);
      expect(ranked.length).toBe(MOCK_PROPERTIES.length);
      const firstDeptoIdx = ranked.findIndex(
        (r) => r.property.propertyType === 'departamento'
      );
      const lastNonDeptoIdx = ranked.reduce(
        (last, r, idx) => (r.property.propertyType !== 'departamento' ? idx : last),
        -1
      );
      expect(firstDeptoIdx).toBeGreaterThan(lastNonDeptoIdx);
    });

    it('Migra de forma segura etiquetas heredadas de localStorage (imprescindible/me_gustaria/extra)', () => {
      const migrated = migratePersistedArchetype({
        isSaved: true,
        tags: [
          { id: 'legacy-1', label: 'Casa', category: 'tipo', priority: 'imprescindible' },
          { id: 'legacy-2', label: 'Ñuñoa', category: 'ubicacion', priority: 'me_gustaria' },
          { id: 'legacy-3', label: 'Piscina', category: 'exterior', priority: 'extra' },
        ],
      });

      expect(migrated.propertyType).toBe('casa');
      expect(migrated.tags.find((t) => t.id === 'legacy-1')?.priority).toBe('ideal');
      expect(migrated.tags.find((t) => t.id === 'legacy-2')?.priority).toBe('opcional');
      expect(migrated.tags.find((t) => t.id === 'legacy-3')?.priority).toBe('opcional');
    });

    it('Valida catálogo geográfico de Chile (16 regiones, comunas y barrios) y compatibilidad con Barrio/Región en financialEngine', () => {
      const regions = CHILE_LOCATIONS.filter((l) => l.kind === 'Región');
      const comunas = CHILE_LOCATIONS.filter((l) => l.kind === 'Comuna');
      const barrios = CHILE_LOCATIONS.filter((l) => l.kind === 'Barrio');

      expect(regions.length).toBe(16);
      expect(comunas.length).toBeGreaterThanOrEqual(345);
      expect(barrios.length).toBeGreaterThanOrEqual(40);
      expect(NEARBY_LOCATIONS_SIMULATED.length).toBe(8);
      expect(NEARBY_LOCATIONS_SIMULATED[0].name).toBe('San Carlos de Apoquindo');
      expect(NEARBY_LOCATIONS_SIMULATED[0].kind).toBe('Barrio');

      // Búsqueda insensible a tildes y mayúsculas
      const resNunoa = searchChileLocations('nunoa');
      expect(resNunoa.some((l) => l.name === 'Ñuñoa' && l.kind === 'Comuna')).toBe(true);

      const resSanCarlos = searchChileLocations('san carlos');
      expect(
        resSanCarlos.some(
          (l) =>
            l.name === 'San Carlos de Apoquindo' &&
            l.kind === 'Barrio' &&
            l.parentComuna === 'Las Condes'
        )
      ).toBe(true);

      // Compatibilidad con Barrio (San Carlos de Apoquindo -> Las Condes) en UF estimada y scoring
      const archBarrio = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't1', label: 'Casa', category: 'tipo', priority: 'ideal' },
        { id: 'u1', label: 'San Carlos de Apoquindo', category: 'ubicacion', priority: 'ideal' },
      ]);
      const estBarrioUF = calculateArchetypeEstimatedUF(archBarrio);
      expect(estBarrioUF).toBeGreaterThan(5500);
      const scoredBarrio = filterAndScoreProperties(archBarrio, 25000000);
      expect(scoredBarrio[0].property.commune).toBe('Las Condes');
      expect(scoredBarrio[0].property.propertyType).toBe('casa');

      // Compatibilidad con Región explícita (Región de Valparaíso)
      const archRegion = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't1', label: 'Departamento', category: 'tipo', priority: 'ideal' },
        { id: 'u1', label: 'Región de Valparaíso', category: 'ubicacion', priority: 'ideal' },
      ]);
      const scoredRegion = filterAndScoreProperties(archRegion, 18000000);
      expect(scoredRegion[0].property.region).toBe('Valparaíso');
      expect(scoredRegion[0].matchScore).toBeGreaterThanOrEqual(90);
    });

    it('Verifica que el arquetipo inicial parte completamente vacío en los 3 pasos y sin NaN en cálculos', () => {
      expect(INITIAL_ARCHETYPE.propertyType).toBeNull();
      expect(INITIAL_ARCHETYPE.communes).toEqual([]);
      expect(INITIAL_ARCHETYPE.region).toBe('');
      expect(INITIAL_ARCHETYPE.bedrooms).toBeNull();
      expect(INITIAL_ARCHETYPE.bathrooms).toBeNull();
      expect(INITIAL_ARCHETYPE.tags).toEqual([]);
      expect(INITIAL_ARCHETYPE.isSaved).toBe(false);

      expect(calculateArchetypeEstimatedUF(INITIAL_ARCHETYPE)).toBe(0);

      const emptyMetrics = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 18000000,
        deposits: [],
        events: [],
        archetype: INITIAL_ARCHETYPE,
      });
      expect(Number.isNaN(emptyMetrics.propertyEstimatedPriceUF)).toBe(false);
      expect(Number.isNaN(emptyMetrics.savingsProgress)).toBe(false);
      expect(emptyMetrics.propertyEstimatedPriceUF).toBe(0);
      expect(emptyMetrics.downPaymentTargetCLP).toBe(0);
      expect(emptyMetrics.savingsProgress).toBe(0);
      expect(emptyMetrics.estimatedMonthsRemaining).toBeNull();
      expect(emptyMetrics.isGoalReached).toBe(false);
      expect(emptyMetrics.isHomeMarketUnlocked).toBe(false);
    });

    it('Valida coordenadas reales de Chile, UDD San Carlos de Apoquindo y precios promedio por sector según tipo de vivienda', () => {
      expect(UDD_SAN_CARLOS_COORDS.lat).toBeCloseTo(-33.3948, 4);
      expect(UDD_SAN_CARLOS_COORDS.lng).toBeCloseTo(-70.5067, 4);

      // Todas las ubicaciones del catálogo tienen coordenadas y precio base válidos
      expect(
        CHILE_LOCATIONS.every(
          (loc) =>
            Number.isFinite(loc.lat) &&
            Number.isFinite(loc.lng) &&
            loc.lat < -17 &&
            loc.lat > -56 &&
            loc.lng < -66 &&
            loc.lng > -110 &&
            loc.baseAvgPriceUF > 0
        )
      ).toBe(true);

      // Ubicaciones explorables en el mapa incluyen el entorno de UDD San Carlos de Apoquindo
      const exploreNames = MAP_EXPLORE_LOCATIONS.map((l) => l.name);
      expect(exploreNames).toContain('San Carlos de Apoquindo');
      expect(exploreNames).toContain('Las Condes');
      expect(exploreNames).toContain('Providencia');
      expect(exploreNames).toContain('Ñuñoa');

      // Coordenadas exactas de comunas clave fuera de RM para panTo
      const vina = findChileLocationByName('Viña del Mar');
      const conce = findChileLocationByName('Concepción');
      expect(vina).toBeDefined();
      expect(conce).toBeDefined();
      expect(vina!.lat).toBeCloseTo(-33.0245, 2);
      expect(conce!.lat).toBeCloseTo(-36.8201, 2);

      // Precio promedio por sector se adapta dinámicamente al tipo de vivienda Ideal
      const lasCondesDepto = getLocationAveragePriceUF('Las Condes', 'departamento');
      const lasCondesCasa = getLocationAveragePriceUF('Las Condes', 'casa');
      const lasCondesTerreno = getLocationAveragePriceUF('Las Condes', 'terreno');
      expect(lasCondesDepto).toBeGreaterThanOrEqual(5000);
      expect(lasCondesCasa).toBeGreaterThan(lasCondesDepto);
      expect(lasCondesTerreno).toBeLessThan(lasCondesDepto);

      // Barrios y regiones también calculan promedios válidos
      expect(
        getLocationAveragePriceUF('San Carlos de Apoquindo', 'departamento')
      ).toBeGreaterThanOrEqual(5400);
      expect(
        getLocationAveragePriceUF('Región de Valparaíso', 'parcela')
      ).toBeGreaterThan(2000);
    });
  });

  describe('Etapa 4: Ranking HomeMarket (catálogo real), penalización Descartar y desglose MatchBreakdown', () => {
    it('Ordena todas las propiedades reales estrictamente de mayor a menor afinidad y nunca devuelve 0 resultados aunque haya múltiples descartes', () => {
      const archWithDiscards = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 'tipo-departamento', label: 'Departamento', category: 'tipo', priority: 'ideal' },
        { id: 'tipo-casa', label: 'Casa', category: 'tipo', priority: 'descartar' },
        { id: 'ubicacion-providencia', label: 'Providencia', category: 'ubicacion', priority: 'ideal' },
        { id: 'ubicacion-las-condes', label: 'Las Condes', category: 'ubicacion', priority: 'opcional' },
        { id: 'ubicacion-santiago-centro', label: 'Santiago Centro', category: 'ubicacion', priority: 'descartar' },
        { id: 'interior-2-dormitorios', label: '2 dormitorios', category: 'interior', priority: 'ideal' },
        { id: 'interior-2-banos', label: '2 baños', category: 'interior', priority: 'ideal' },
        { id: 'conectividad-cerca-del-metro', label: 'Cerca del metro', category: 'conectividad', priority: 'ideal' },
        { id: 'exterior-piscina', label: 'Piscina', category: 'exterior', priority: 'opcional' },
      ]);

      const ranked = filterAndScoreProperties(archWithDiscards, 32000000);

      // Nunca 0 resultados: siempre mantiene el catálogo completo real
      expect(ranked.length).toBeGreaterThanOrEqual(24);
      expect(ranked.length).toBe(MOCK_PROPERTIES.length);

      // Orden descendente estricto por matchScore
      for (let i = 1; i < ranked.length; i += 1) {
        expect(ranked[i - 1].matchScore).toBeGreaterThanOrEqual(
          ranked[i].matchScore
        );
      }

      // Las primeras propiedades deben ser Departamentos en Providencia sin descartes
      expect(ranked[0].property.propertyType).toBe('departamento');
      expect(ranked[0].property.commune).toBe('Providencia');
      expect(ranked[0].matchScore).toBeGreaterThanOrEqual(85);
      expect(
        ranked[0].matchBreakdown.some(
          (b) => b.importance === 'descartar' && b.matched
        )
      ).toBe(false);

      // Todas las propiedades que coinciden con criterios Descartar (Casa o Santiago Centro)
      // quedan penalizadas (<= 18%) y relegadas al final del feed con marca explícita en matchBreakdown
      const discardedItems = ranked.filter(
        (r) =>
          r.property.propertyType === 'casa' ||
          r.property.commune === 'Santiago Centro'
      );
      const nonDiscardedItems = ranked.filter(
        (r) =>
          r.property.propertyType !== 'casa' &&
          r.property.commune !== 'Santiago Centro'
      );

      expect(discardedItems.length).toBeGreaterThan(0);
      expect(nonDiscardedItems.length).toBeGreaterThan(0);

      const minNonDiscardedScore = Math.min(
        ...nonDiscardedItems.map((r) => r.matchScore)
      );
      for (const item of discardedItems) {
        expect(item.matchScore).toBeLessThanOrEqual(18);
        expect(item.matchScore).toBeLessThan(minNonDiscardedScore);
        expect(
          item.matchBreakdown.some(
            (b) => b.importance === 'descartar' && b.matched && b.impact === 'negative'
          )
        ).toBe(true);
      }
    });

    it('Genera un desglose completo de compatibilidad (Ideal, Opcional, Dormitorios/Baños y Descartados)', () => {
      const arch = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 'tipo-departamento', label: 'Departamento', category: 'tipo', priority: 'ideal' },
        { id: 'ubicacion-nunoa', label: 'Ñuñoa', category: 'ubicacion', priority: 'ideal' },
        { id: 'interior-2-dormitorios', label: '2 dormitorios', category: 'interior', priority: 'ideal' },
        { id: 'interior-2-banos', label: '2 baños', category: 'interior', priority: 'ideal' },
        { id: 'exterior-terraza', label: 'Terraza', category: 'exterior', priority: 'opcional' },
        { id: 'tipo-parcela', label: 'Parcela', category: 'tipo', priority: 'descartar' },
      ]);

      const ranked = filterAndScoreProperties(arch, 30000000);
      const topDepto = ranked[0];

      // Verifica categorías presentes en el desglose del mejor resultado
      expect(topDepto.matchBreakdown.some((b) => b.category === 'tipo' && b.importance === 'ideal' && b.matched)).toBe(true);
      expect(topDepto.matchBreakdown.some((b) => b.category === 'ubicacion' && b.importance === 'ideal' && b.matched)).toBe(true);
      expect(topDepto.matchBreakdown.some((b) => b.category === 'dormitorios')).toBe(true);
      expect(topDepto.matchBreakdown.some((b) => b.category === 'banos')).toBe(true);
      expect(topDepto.matchBreakdown.some((b) => b.importance === 'opcional' && b.label === 'Terraza')).toBe(true);

      // Verifica desglose de una propiedad con diferencia de dormitorios
      const diffBedsDepto = ranked.find(
        (r) =>
          r.property.propertyType === 'departamento' &&
          r.property.commune === 'Ñuñoa' &&
          r.property.bedrooms !== 2
      );
      if (diffBedsDepto) {
        const bedEntry = diffBedsDepto.matchBreakdown.find(
          (b) => b.category === 'dormitorios'
        );
        expect(bedEntry).toBeDefined();
        expect(bedEntry?.matched).toBe(false);
      }

      // Verifica desglose de una parcela marcada como Descartar
      const parcelaItem = ranked.find((r) => r.property.propertyType === 'parcela');
      expect(parcelaItem).toBeDefined();
      expect(parcelaItem!.matchScore).toBeLessThanOrEqual(18);
      expect(
        parcelaItem!.matchBreakdown.some(
          (b) => b.category === 'tipo' && b.importance === 'descartar' && b.matched
        )
      ).toBe(true);
    });

    it('Bug crítico corregido: tocar Terreno vacío en Paso 1 sin depósitos NO dispara el modal del 85% y exige mínimo 20% de pie', () => {
      // 1 toque en Terreno vacío -> estado 'descartar' (sin vivienda Ideal definida)
      const tagsAfterFirstTap = cyclePropertyTypeInTags([], 'terreno');
      expect(tagsAfterFirstTap.find((t) => t.id === 'tipo-terreno')?.priority).toBe(
        'descartar'
      );
      const archDiscardedTerreno = syncArchetypeFromTags(
        INITIAL_ARCHETYPE,
        tagsAfterFirstTap
      );
      expect(hasIdealPropertyType(archDiscardedTerreno)).toBe(false);

      const metricsFirstTap = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 18000000,
        deposits: [],
        events: [],
        archetype: archDiscardedTerreno,
        hasCompletedInitialArchetype: false,
      });

      expect(metricsFirstTap.propertyEstimatedPriceUF).toBe(0);
      expect(metricsFirstTap.downPaymentTargetUF).toBe(0);
      expect(metricsFirstTap.savingsProgress).toBe(0);
      expect(metricsFirstTap.isHomeMarketUnlocked).toBe(false);

      // 2 toques en Terreno vacío -> estado 'opcional' (aún sin vivienda Ideal definida)
      const tagsAfterSecondTap = cyclePropertyTypeInTags(
        tagsAfterFirstTap,
        'terreno'
      );
      expect(tagsAfterSecondTap.find((t) => t.id === 'tipo-terreno')?.priority).toBe(
        'opcional'
      );
      const archOptionalTerreno = syncArchetypeFromTags(
        INITIAL_ARCHETYPE,
        tagsAfterSecondTap
      );
      expect(hasIdealPropertyType(archOptionalTerreno)).toBe(false);

      const metricsSecondTap = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 18000000,
        deposits: [],
        events: [],
        archetype: archOptionalTerreno,
        hasCompletedInitialArchetype: false,
      });

      expect(metricsSecondTap.propertyEstimatedPriceUF).toBe(0);
      expect(metricsSecondTap.downPaymentTargetUF).toBe(0);
      expect(metricsSecondTap.savingsProgress).toBe(0);
      expect(metricsSecondTap.isHomeMarketUnlocked).toBe(false);

      // 3 toques en Terreno vacío -> estado 'ideal', aún dentro del wizard (!hasCompletedInitialArchetype)
      const tagsAfterThirdTap = cyclePropertyTypeInTags(
        tagsAfterSecondTap,
        'terreno'
      );
      expect(tagsAfterThirdTap.find((t) => t.id === 'tipo-terreno')?.priority).toBe(
        'ideal'
      );
      const archIdealTerreno = syncArchetypeFromTags(
        INITIAL_ARCHETYPE,
        tagsAfterThirdTap
      );
      expect(hasIdealPropertyType(archIdealTerreno)).toBe(true);

      // Incluso si se pasa 10% (FOGAES), Terreno vacío debe forzar al menos 20% de pie
      const metricsThirdTap = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 18000000,
        deposits: [],
        events: [],
        archetype: archIdealTerreno,
        downPaymentPercentage: 10,
        hasCompletedInitialArchetype: false,
      });

      expect(metricsThirdTap.downPaymentPercentage).toBeGreaterThanOrEqual(20);
      expect(metricsThirdTap.propertyEstimatedPriceUF).toBeGreaterThanOrEqual(2800);
      expect(metricsThirdTap.savingsProgress).toBeLessThan(85);
      expect(metricsThirdTap.isHomeMarketUnlocked).toBe(false);

      // No se dispara celebración ni siquiera si se simulara un depósito antes de completar el arquetipo inicial
      expect(
        shouldTriggerUnlockCelebrationOnDeposit({
          hasCompletedInitialArchetype: false,
          hasSeenUnlockCelebration: false,
          previousMetrics: metricsSecondTap,
          nextMetrics: metricsThirdTap,
        })
      ).toBe(false);
    });

    it('El modal del 85% SÍ se dispara únicamente tras un depósito real que cruza el umbral después de completar el arquetipo', () => {
      const savedArchetype = { ...BASE_NUNOA_DEPTO, isSaved: true };

      // Con $7.200.000 (20% de $36.000.000, bajo el pie FOGAES mínimo en Ñuñoa)
      const beforeDeposit = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 7200000,
        deposits: [],
        events: [],
        archetype: savedArchetype,
        hasCompletedInitialArchetype: true,
      });
      expect(beforeDeposit.savingsProgress).toBe(20);
      expect(beforeDeposit.isHomeMarketUnlocked).toBe(false);

      // Depósito parcial que NO cruza el 85% ni cubre el pie FOGAES (20% -> 25%): no dispara celebración
      const afterSmallDeposit = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 7200000,
        deposits: [
          {
            id: 'dep-small',
            amountCLP: 1800000,
            dateLabel: 'Hoy',
            note: 'Aporte parcial',
          },
        ],
        events: [],
        archetype: savedArchetype,
        hasCompletedInitialArchetype: true,
      });
      expect(afterSmallDeposit.savingsProgress).toBe(25);
      expect(
        shouldTriggerUnlockCelebrationOnDeposit({
          hasCompletedInitialArchetype: true,
          hasSeenUnlockCelebration: false,
          previousMetrics: beforeDeposit,
          nextMetrics: afterSmallDeposit,
        })
      ).toBe(false);

      // Depósito real que cruza el 85% (25% -> 85%): SÍ dispara celebración
      const afterUnlockDeposit = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 7200000,
        deposits: [
          {
            id: 'dep-unlock-real',
            amountCLP: 23400000,
            dateLabel: 'Hoy',
            note: 'Depósito Bci Pass',
          },
        ],
        events: [],
        archetype: savedArchetype,
        hasCompletedInitialArchetype: true,
      });
      expect(afterUnlockDeposit.savingsProgress).toBe(85);
      expect(afterUnlockDeposit.isHomeMarketUnlocked).toBe(true);
      expect(
        shouldTriggerUnlockCelebrationOnDeposit({
          hasCompletedInitialArchetype: true,
          hasSeenUnlockCelebration: false,
          previousMetrics: afterSmallDeposit,
          nextMetrics: afterUnlockDeposit,
        })
      ).toBe(true);

      // Si ya se celebró anteriormente (`hasSeenUnlockCelebration: true`), no vuelve a dispararse
      expect(
        shouldTriggerUnlockCelebrationOnDeposit({
          hasCompletedInitialArchetype: true,
          hasSeenUnlockCelebration: true,
          previousMetrics: afterSmallDeposit,
          nextMetrics: afterUnlockDeposit,
        })
      ).toBe(false);
    });

    it('Verifica que el estado inicial de la cuenta parte en $0 CLP (0 UF), historial vacío y capacidad mensual de $600.000 intacta', () => {
      expect(DEFAULT_PERSISTED_STATE.initialSavings).toBe(0);
      expect(DEFAULT_PERSISTED_STATE.deposits).toEqual([]);
      expect(DEFAULT_PERSISTED_STATE.baseMonthlyIncome).toBe(2500000);
      expect(DEFAULT_PERSISTED_STATE.baseMonthlyExpenses).toBe(1600000);
      expect(DEFAULT_PERSISTED_STATE.baseMonthlySavingCapacity).toBe(600000);
      expect(DEFAULT_PERSISTED_STATE.hasCompletedInitialArchetype).toBe(false);

      // Con saldo $0 y arquetipo guardado (4.500 UF -> Pie 900 UF = $36.000.000)
      const zeroMetrics = computeFinancialMetrics({
        baseMonthlyIncome: DEFAULT_PERSISTED_STATE.baseMonthlyIncome,
        baseMonthlyExpenses: DEFAULT_PERSISTED_STATE.baseMonthlyExpenses,
        baseMonthlySavingCapacity:
          DEFAULT_PERSISTED_STATE.baseMonthlySavingCapacity,
        initialSavings: DEFAULT_PERSISTED_STATE.initialSavings,
        deposits: DEFAULT_PERSISTED_STATE.deposits,
        events: [],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        hasCompletedInitialArchetype: true,
      });

      expect(zeroMetrics.currentSavings).toBe(0);
      expect(zeroMetrics.savingsProgress).toBe(0);
      expect(zeroMetrics.remainingAmount).toBe(36000000);
      expect(zeroMetrics.estimatedMonthsRemaining).toBe(60);
      expect(zeroMetrics.isHomeMarketUnlocked).toBe(false);
      expect(Number.isNaN(zeroMetrics.savingsProgress)).toBe(false);

      // Al depositar $30.600.000 (85% del pie desde $0), desbloquea HomeMarket y dispara celebración
      const afterDepositFromZero = computeFinancialMetrics({
        baseMonthlyIncome: DEFAULT_PERSISTED_STATE.baseMonthlyIncome,
        baseMonthlyExpenses: DEFAULT_PERSISTED_STATE.baseMonthlyExpenses,
        baseMonthlySavingCapacity:
          DEFAULT_PERSISTED_STATE.baseMonthlySavingCapacity,
        initialSavings: 0,
        deposits: [
          {
            id: 'dep-from-zero-85',
            amountCLP: 30600000,
            dateLabel: 'Hoy',
            note: 'Depósito Bci Pass',
          },
        ],
        events: [],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        hasCompletedInitialArchetype: true,
      });

      expect(afterDepositFromZero.currentSavings).toBe(30600000);
      expect(afterDepositFromZero.savingsProgress).toBe(85);
      expect(afterDepositFromZero.isHomeMarketUnlocked).toBe(true);
      expect(
        shouldTriggerUnlockCelebrationOnDeposit({
          hasCompletedInitialArchetype: true,
          hasSeenUnlockCelebration: false,
          previousMetrics: zeroMetrics,
          nextMetrics: afterDepositFromZero,
        })
      ).toBe(true);
    });
  });

  describe('Nuevas funcionalidades: Meta de ahorro mensual, años/meses, 100% pie HomeMarket y activeTargetProperty', () => {
    it('Formatea correctamente duraciones en años y meses con formatDurationYearsMonths', () => {
      expect(formatDurationYearsMonths(63)).toBe('5 años y 3 meses');
      expect(formatDurationYearsMonths(57)).toBe('4 años y 9 meses');
      expect(formatDurationYearsMonths(12)).toBe('1 año');
      expect(formatDurationYearsMonths(24)).toBe('2 años');
      expect(formatDurationYearsMonths(13)).toBe('1 año y 1 mes');
      expect(formatDurationYearsMonths(7)).toBe('7 meses');
      expect(formatDurationYearsMonths(1)).toBe('1 mes');
      expect(formatDurationYearsMonths(0)).toBe('¡Pie alcanzado!');
      expect(formatDurationYearsMonths(null)).toBe('Sin proyección');
    });

    it('Clasifica el ahorro mensual (bajo / equilibrado / alto / supera ingresos) y recalcula el plazo al modificarlo', () => {
      const income = 2500000;
      const expenses = 1600000;

      const low = assessMonthlySavingsGoal(150000, income, expenses);
      expect(low.tier).toBe('too_low');
      expect(low.canConfirm).toBe(true);

      const balanced = assessMonthlySavingsGoal(600000, income, expenses);
      expect(balanced.tier).toBe('balanced');
      expect(balanced.canConfirm).toBe(true);
      expect(balanced.remainingAfterSavingsCLP).toBe(300000);

      const high = assessMonthlySavingsGoal(850000, income, expenses);
      expect(high.tier).toBe('too_high');
      expect(high.canConfirm).toBe(true);

      const zeroGoal = assessMonthlySavingsGoal(0, income, expenses);
      expect(zeroGoal.canConfirm).toBe(false);

      const exceedsIncome = assessMonthlySavingsGoal(2800000, income, expenses);
      expect(exceedsIncome.tier).toBe('exceeds_income');
      expect(exceedsIncome.canConfirm).toBe(true);

      // Recálculo dinámico del plazo al superar el ingreso (ej. $3.000.000 con ingresos externos)
      const at3M = computeFinancialMetrics({
        baseMonthlyIncome: income,
        baseMonthlyExpenses: expenses,
        baseMonthlySavingCapacity: 3000000,
        initialSavings: 0,
        deposits: [],
        events: [],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        hasCompletedInitialArchetype: true,
      });
      expect(at3M.estimatedMonthsRemaining).toBe(12);
      expect(formatDurationYearsMonths(at3M.estimatedMonthsRemaining)).toBe(
        '1 año'
      );

      // Recálculo dinámico del plazo al cambiar monthlySavingsGoalCLP
      const at600k = computeFinancialMetrics({
        baseMonthlyIncome: income,
        baseMonthlyExpenses: expenses,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 0,
        deposits: [],
        events: [],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        hasCompletedInitialArchetype: true,
      });
      const at900k = computeFinancialMetrics({
        baseMonthlyIncome: income,
        baseMonthlyExpenses: expenses,
        baseMonthlySavingCapacity: 900000,
        initialSavings: 0,
        deposits: [],
        events: [],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        hasCompletedInitialArchetype: true,
      });

      expect(at600k.estimatedMonthsRemaining).toBe(60);
      expect(formatDurationYearsMonths(at600k.estimatedMonthsRemaining)).toBe(
        '5 años'
      );
      expect(at900k.estimatedMonthsRemaining).toBe(40);
      expect(formatDurationYearsMonths(at900k.estimatedMonthsRemaining)).toBe(
        '3 años y 4 meses'
      );
    });

    it('Bloquea "Solicitar evaluación Bci" con < 100% del pie de la vivienda y lo habilita exactamente al 100%', () => {
      const propertyPieUF = 900; // $36.000.000
      const propertyPieCLP = propertyPieUF * 40000;

      // 85% del pie ($30.600.000) -> bloqueado para evaluación Bci
      expect(canRequestBciEvaluationForProperty(30600000, propertyPieCLP)).toBe(
        false
      );
      // 99% del pie ($35.640.000) -> bloqueado
      expect(canRequestBciEvaluationForProperty(35640000, propertyPieCLP)).toBe(
        false
      );
      // 100% exacto ($36.000.000) -> habilitado
      expect(canRequestBciEvaluationForProperty(36000000, propertyPieCLP)).toBe(
        true
      );
      // > 100% ($40.000.000) -> habilitado
      expect(canRequestBciEvaluationForProperty(40000000, propertyPieCLP)).toBe(
        true
      );
    });

    it('Al fijar activeTargetProperty reemplaza la meta del arquetipo y recalcula pie, avance y plazo completo', () => {
      const targetProp = MOCK_PROPERTIES.find((p) => p.priceUF === 5250) ?? MOCK_PROPERTIES[0];
      const activeTarget = {
        id: targetProp.id,
        title: targetProp.title,
        developerId: targetProp.developerId,
        developerName: 'Inmobiliaria Partner',
        commune: targetProp.commune,
        neighborhood: targetProp.neighborhood,
        image: targetProp.image,
        propertyType: targetProp.propertyType,
        priceUF: targetProp.priceUF,
        downPaymentPercent: targetProp.downPaymentPercent,
        downPaymentUF: targetProp.downPaymentUF,
        isFogaesEligible: targetProp.priceUF <= 4500,
      };

      // Con $0 de ahorro inicial y meta fijada en propiedad real
      const metricsWithTarget = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 0,
        deposits: [],
        events: [],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        activeTargetProperty: activeTarget,
        hasCompletedInitialArchetype: true,
      });

      expect(metricsWithTarget.propertyEstimatedPriceUF).toBe(targetProp.priceUF);
      expect(metricsWithTarget.downPaymentTargetUF).toBe(targetProp.downPaymentUF);
      expect(metricsWithTarget.downPaymentTargetCLP).toBe(
        targetProp.downPaymentUF * 40000
      );
      expect(metricsWithTarget.estimatedMonthsRemaining).toBe(
        Math.ceil((targetProp.downPaymentUF * 40000) / 600000)
      );

      // Si el usuario completa el 100% del pie de activeTargetProperty mediante depósito,
      // se habilita automáticamente la evaluación Bci
      const afterFullDeposit = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 0,
        deposits: [
          {
            id: 'dep-full-target',
            amountCLP: targetProp.downPaymentUF * 40000,
            dateLabel: 'Hoy',
            note: 'Aporte total pie',
          },
        ],
        events: [],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        activeTargetProperty: activeTarget,
        hasCompletedInitialArchetype: true,
      });

      expect(afterFullDeposit.savingsProgress).toBe(100);
      expect(afterFullDeposit.estimatedMonthsRemaining).toBe(0);
      expect(
        canRequestBciEvaluationForProperty(
          afterFullDeposit.currentSavings,
          afterFullDeposit.downPaymentTargetCLP
        )
      ).toBe(true);
    });
  });

  describe('Etapa B: Alcancía digital + Imprevistos + Nuevas preferencias Paso 3 + SVG + Match', () => {
    it('Las 22 preferencias graficables del Paso 3 mapean al SVG y las 6 de Interior NO alteran el dibujo exterior', () => {
      expect(STEP3_PREFERENCE_CATEGORIES.length).toBe(5);

      const drawableLabels = [
        ...TRANSPORT_CONNECTIVITY_TAGS,
        ...ENVIRONMENT_SERVICES_TAGS,
        ...EXTERIOR_COMMON_TAGS,
        ...LIFESTYLE_SECURITY_TAGS,
      ];
      expect(drawableLabels.length).toBe(22);

      for (const label of drawableLabels) {
        expect(
          isGraphablePreference(label),
          `"${label}" debe ser graficable en IdealHomeScene`
        ).toBe(true);
      }

      expect(INTERIOR_HOME_TAGS.length).toBe(6);
      for (const label of INTERIOR_HOME_TAGS) {
        expect(
          isGraphablePreference(label),
          `Preferencia interior "${label}" NO debe alterar el SVG exterior`
        ).toBe(false);
      }
    });

    it('Las 28 preferencias del Paso 3 tienen cobertura en el catálogo real y afectan el Match Score + Breakdown', () => {
      const allStep3Labels = STEP3_PREFERENCE_CATEGORIES.flatMap((cat) =>
        cat.items.map((label) => ({ label, category: cat.category }))
      );

      for (const { label, category } of allStep3Labels) {
        const arch = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
          { id: 'tipo-departamento', label: 'Departamento', category: 'tipo', priority: 'ideal' },
          { id: 'ubicacion-ñuñoa', label: 'Ñuñoa', category: 'ubicacion', priority: 'ideal' },
          { id: `extra-${label}`, label, category, priority: 'ideal' },
        ]);

        const scored = filterAndScoreProperties(arch, 0);
        const matchedAny = scored.some((item) =>
          item.matchBreakdown.some(
            (b) => b.label === label && b.importance === 'ideal' && b.matched
          )
        );
        expect(
          matchedAny,
          `El catálogo real de propiedades debe cubrir la preferencia "${label}"`
        ).toBe(true);
      }
    });

    it('Imprevistos (emergencia / ingreso extra) actualiza ahorro y plazo protegiendo saldo >= $0', () => {
      const base = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 0,
        deposits: [
          {
            id: 'dep-init',
            amountCLP: 1800000,
            dateLabel: 'Hoy',
            note: 'Aporte inicial',
          },
        ],
        events: [],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        hasCompletedInitialArchetype: true,
      });

      // Beneficio / ingreso extra (+1.200.000) aumenta el avance de la alcancía y acorta el plazo
      const withBenefit = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 0,
        deposits: [
          {
            id: 'dep-init',
            amountCLP: 1800000,
            dateLabel: 'Hoy',
            note: 'Aporte inicial',
          },
        ],
        events: [
          {
            id: 'evt-bono',
            title: 'Bono laboral',
            category: 'positive',
            type: 'income',
            frequency: 'once',
            amountCLP: 1200000,
            effectiveMonthOffset: 0,
            dateLabel: 'Ajuste al ahorro',
            createdAt: 'Hoy',
          },
        ],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        hasCompletedInitialArchetype: true,
      });

      expect(withBenefit.currentSavings).toBe(3000000);
      expect(withBenefit.savingsProgress).toBeGreaterThan(base.savingsProgress);
      expect(withBenefit.estimatedMonthsRemaining!).toBeLessThan(
        base.estimatedMonthsRemaining!
      );

      // Emergencia mayor al saldo actual nunca baja de $0
      const withHugeEmergency = computeFinancialMetrics({
        baseMonthlyIncome: 2500000,
        baseMonthlyExpenses: 1600000,
        baseMonthlySavingCapacity: 600000,
        initialSavings: 0,
        deposits: [
          {
            id: 'dep-init',
            amountCLP: 1800000,
            dateLabel: 'Hoy',
            note: 'Aporte inicial',
          },
        ],
        events: [
          {
            id: 'evt-emergencia',
            title: 'Gasto de salud',
            category: 'negative',
            type: 'expense',
            frequency: 'once',
            amountCLP: 5000000,
            effectiveMonthOffset: 0,
            dateLabel: 'Ajuste al ahorro',
            createdAt: 'Hoy',
          },
        ],
        archetype: { ...BASE_NUNOA_DEPTO, isSaved: true },
        hasCompletedInitialArchetype: true,
      });

      expect(withHugeEmergency.currentSavings).toBe(0);
      expect(withHugeEmergency.savingsProgress).toBe(0);
      expect(withHugeEmergency.estimatedMonthsRemaining!).toBeGreaterThan(
        base.estimatedMonthsRemaining!
      );
    });

    it('Alcancía Figma Paso3-0: nivel de llenado verde (0%, 25%, 37%, 50%, 75%, 85%, 100%) coincide con las marcas horizontales', () => {
      const y0 = computePiggyFillTopY(0);
      const y25 = computePiggyFillTopY(25);
      const y37 = computePiggyFillTopY(37);
      const y50 = computePiggyFillTopY(50);
      const y75 = computePiggyFillTopY(75);
      const y85 = computePiggyFillTopY(85);
      const y100 = computePiggyFillTopY(100);

      // Estrictamente monótono (al subir el %, la coordenada Y superior del relleno baja hacia 0)
      expect(y0).toBeGreaterThan(200);
      expect(y25).toBeLessThan(y0);
      expect(y37).toBeLessThan(y25);
      expect(y50).toBeLessThan(y37);
      expect(y75).toBeLessThan(y50);
      expect(y85).toBeLessThan(y75);
      expect(y100).toBe(0);

      // Precisión respecto a las marcas exactas de Figma Paso3-0 (25%≈158, 37%≈136, 50%≈113, 75%≈69)
      expect(Math.abs(y25 - 158)).toBeLessThan(2);
      expect(Math.abs(y37 - 136)).toBeLessThan(1);
      expect(Math.abs(y50 - 113)).toBeLessThan(1.5);
      expect(Math.abs(y75 - 69)).toBeLessThan(2);
    });

    it('DepositHistoryModal agrupa depósitos, ingresos sorpresa y gastos inesperados por mes con subtotales en CLP y UF', () => {
      const groups = groupSavingsMovementsByMonth(
        [
          {
            id: 'dep-nov',
            amountCLP: 600000,
            dateLabel: '12 Noviembre 2026',
            note: 'Depósito mensual',
          },
          {
            id: 'dep-oct',
            amountCLP: 800000,
            dateLabel: '10 Octubre 2026',
            note: 'Depósito mensual',
          },
        ],
        [
          {
            id: 'evt-sorpresa',
            title: 'Ingreso sorpresa',
            category: 'positive',
            type: 'income',
            frequency: 'once',
            amountCLP: 400000,
            effectiveMonthOffset: 0,
            dateLabel: '18 Noviembre 2026',
            createdAt: 'Simulación',
          },
          {
            id: 'evt-gasto',
            title: 'Gasto inesperado',
            category: 'negative',
            type: 'expense',
            frequency: 'once',
            amountCLP: 200000,
            effectiveMonthOffset: 0,
            dateLabel: '22 Noviembre 2026',
            createdAt: 'Simulación',
          },
        ],
        40000
      );

      expect(groups.length).toBe(2);
      // Mes más reciente primero (Noviembre 2026)
      expect(groups[0].monthLabel).toBe('Noviembre 2026');
      expect(groups[0].items.length).toBe(3);
      // 600.000 + 400.000 - 200.000 = 800.000 CLP (20 UF)
      expect(groups[0].subtotalCLP).toBe(800000);
      expect(groups[0].subtotalUF).toBe(20);
      expect(groups[0].items.some((i) => i.typeLabel === 'Depósito')).toBe(true);
      expect(groups[0].items.some((i) => i.typeLabel === 'Ingreso sorpresa')).toBe(true);
      expect(groups[0].items.some((i) => i.typeLabel === 'Gasto inesperado')).toBe(true);

      // Octubre 2026
      expect(groups[1].monthLabel).toBe('Octubre 2026');
      expect(groups[1].subtotalCLP).toBe(800000);
      expect(groups[1].subtotalUF).toBe(20);
    });
  });

  describe('Mejoras técnicas y de UX: Distancia geográfica/región, Simulador sin colisiones y Huella de preferencias', () => {
    it('Valida COMMUNE_COORDS con {lat, lng, region} y fórmula de Haversine (calculateDistanceKm)', () => {
      const requiredCommunes = [
        'lo barnechea',
        'las condes',
        'vitacura',
        'providencia',
        'nunoa',
        'la reina',
        'macul',
        'penalolen',
        'santiago centro',
        'la florida',
        'puente alto',
        'san bernardo',
        'maipu',
        'colina',
        'chicureo',
        'pirque',
        'valparaiso',
        'vina del mar',
        'concon',
        'concepcion',
        'la serena',
        'antofagasta',
        'temuco',
        'pucon',
        'puerto varas',
      ];

      for (const key of requiredCommunes) {
        const entry = COMMUNE_COORDS[key];
        expect(entry, `COMMUNE_COORDS debe incluir "${key}"`).toBeDefined();
        expect(Number.isFinite(entry.lat)).toBe(true);
        expect(Number.isFinite(entry.lng)).toBe(true);
        expect(entry.region.length).toBeGreaterThan(3);
      }

      // Distancias reales coherentes en km
      const dLasCondesVitacura = calculateDistanceKm(
        COMMUNE_COORDS['las condes'],
        COMMUNE_COORDS['vitacura']
      );
      const dLasCondesLaFlorida = calculateDistanceKm(
        COMMUNE_COORDS['las condes'],
        COMMUNE_COORDS['la florida']
      );
      const dLasCondesSanBernardo = calculateDistanceKm(
        COMMUNE_COORDS['las condes'],
        COMMUNE_COORDS['san bernardo']
      );
      const dLasCondesConcepcion = calculateDistanceKm(
        COMMUNE_COORDS['las condes'],
        COMMUNE_COORDS['concepcion']
      );

      expect(dLasCondesVitacura).toBeGreaterThan(1);
      expect(dLasCondesVitacura).toBeLessThan(6);
      expect(dLasCondesLaFlorida).toBeGreaterThan(10);
      expect(dLasCondesLaFlorida).toBeLessThan(16);
      expect(dLasCondesSanBernardo).toBeGreaterThan(20);
      expect(dLasCondesConcepcion).toBeGreaterThan(400);
    });

    it('Con Lo Barnechea y Las Condes como Ideal: prioriza ideal > vecina > La Florida > San Bernardo > otra región (Biobío/Valparaíso)', () => {
      const archOriente = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't-casa', label: 'Casa', category: 'tipo', priority: 'ideal' },
        { id: 'u-lb', label: 'Lo Barnechea', category: 'ubicacion', priority: 'ideal' },
        { id: 'u-lc', label: 'Las Condes', category: 'ubicacion', priority: 'ideal' },
        { id: 'b-3', label: '3 dormitorios', category: 'interior', priority: 'ideal' },
        { id: 'ba-2', label: '2 baños', category: 'interior', priority: 'ideal' },
      ]);

      const template = MOCK_PROPERTIES.find((p) => p.propertyType === 'casa')!;
      const makeProp = (
        id: string,
        commune: string,
        region: string
      ) => ({
        ...template,
        id,
        title: `Casa prueba ${commune}`,
        propertyType: 'casa' as const,
        commune,
        neighborhood: commune,
        region,
        bedrooms: 3,
        bathrooms: 2,
      });

      const propLasCondes = makeProp('p-lc', 'Las Condes', 'Región Metropolitana');
      const propLoBarnechea = makeProp('p-lb', 'Lo Barnechea', 'Región Metropolitana');
      const propVitacura = makeProp('p-vit', 'Vitacura', 'Región Metropolitana');
      const propLaFlorida = makeProp('p-lf', 'La Florida', 'Región Metropolitana');
      const propSanBernardo = makeProp('p-sb', 'San Bernardo', 'Región Metropolitana');
      const propValparaiso = makeProp('p-val', 'Valparaíso', 'Valparaíso');
      const propConcepcion = makeProp('p-ccp', 'Concepción', 'Biobío');

      const ranked = filterAndScoreProperties(archOriente, 20000000, 40000, [
        propConcepcion,
        propSanBernardo,
        propValparaiso,
        propLaFlorida,
        propVitacura,
        propLasCondes,
        propLoBarnechea,
      ]);

      const scoreOf = (id: string) =>
        ranked.find((r) => r.property.id === id)!;

      // 1. Coincidencia exacta ideal (Las Condes / Lo Barnechea) = máxima compatibilidad (100%)
      expect(scoreOf('p-lc').matchScore).toBe(100);
      expect(scoreOf('p-lb').matchScore).toBe(100);

      // 2. Las Condes / Lo Barnechea >> La Florida y San Bernardo
      expect(scoreOf('p-lc').matchScore - scoreOf('p-lf').matchScore).toBeGreaterThanOrEqual(20);
      expect(scoreOf('p-lc').matchScore - scoreOf('p-sb').matchScore).toBeGreaterThanOrEqual(35);

      // 3. Gradiente geográfico dentro de RM: ideal > vecina (<= 6km) > media (La Florida) > lejana (San Bernardo)
      expect(scoreOf('p-vit').matchScore).toBeGreaterThan(scoreOf('p-lf').matchScore);
      expect(scoreOf('p-lf').matchScore).toBeGreaterThan(scoreOf('p-sb').matchScore);

      // 4. La Florida y San Bernardo (misma región) > propiedades equivalentes en otra región (Biobío / Valparaíso)
      expect(scoreOf('p-lf').matchScore).toBeGreaterThan(scoreOf('p-val').matchScore);
      expect(scoreOf('p-lf').matchScore).toBeGreaterThan(scoreOf('p-ccp').matchScore);
      expect(scoreOf('p-sb').matchScore).toBeGreaterThan(scoreOf('p-val').matchScore);
      expect(scoreOf('p-sb').matchScore).toBeGreaterThan(scoreOf('p-ccp').matchScore);

      // 5. Otra región acotada claramente por debajo (<= 46%)
      expect(scoreOf('p-ccp').matchScore).toBeLessThanOrEqual(46);
      expect(scoreOf('p-val').matchScore).toBeLessThanOrEqual(46);

      // 6. Desglose transparente en matchBreakdown
      const sbLoc = scoreOf('p-sb').matchBreakdown.find((b) => b.category === 'ubicacion')!;
      expect(sbLoc.distanceKm).toBeGreaterThan(14);
      expect(sbLoc.reason).toContain('Penalización por distancia');
      expect(sbLoc.reason).toContain('km');

      const ccpLoc = scoreOf('p-ccp').matchBreakdown.find((b) => b.category === 'ubicacion')!;
      expect(ccpLoc.isDifferentRegion).toBe(true);
      expect(ccpLoc.score).toBeLessThanOrEqual(5);
      expect(ccpLoc.reason).toContain('Otra región');
      expect(ccpLoc.reason).toContain('Penalización regional');

      // 7. Orden descendente estricto del ranking
      for (let i = 1; i < ranked.length; i += 1) {
        expect(ranked[i - 1].matchScore).toBeGreaterThanOrEqual(ranked[i].matchScore);
      }
    });

    it('Simulador de Hogar (IdealHomeScene): distribuye 10+ y hasta las 22 preferencias a todo el ancho sin ninguna superposición', () => {
      const allDrawableLabels = [
        ...TRANSPORT_CONNECTIVITY_TAGS,
        ...ENVIRONMENT_SERVICES_TAGS,
        ...EXTERIOR_COMMON_TAGS,
        ...LIFESTYLE_SECURITY_TAGS,
      ];

      const fullArch = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't-casa', label: 'Casa', category: 'tipo', priority: 'ideal' },
        ...allDrawableLabels.map((label, idx) => ({
          id: `pref-${idx}`,
          label,
          category: (idx < 11 ? 'conectividad' : 'exterior') as 'conectividad' | 'exterior',
          priority: (idx % 3 === 0 ? 'opcional' : 'ideal') as 'ideal' | 'opcional',
        })),
      ]);

      const placed = computeSceneSlotPlacements(fullArch);

      expect(placed.leftSlots.length).toBe(8);
      expect(placed.rightSlots.length).toBe(8);
      expect(placed.foregroundSlots.length).toBe(2);

      // Verificar cero colisiones y límites estrictos en Zona 3 (izquierda)
      for (let i = 0; i < placed.leftSlots.length; i += 1) {
        const s = placed.leftSlots[i];
        expect(s.xLeft).toBeGreaterThanOrEqual(SCENE_VIEWBOX.leftZone.xMin - 0.1);
        expect(s.xRight).toBeLessThanOrEqual(SCENE_VIEWBOX.leftZone.xMax + 0.1);
        if (i > 0) {
          expect(s.xLeft).toBeGreaterThan(placed.leftSlots[i - 1].xRight);
        }
      }

      // Verificar cero colisiones y límites estrictos en Zona 4 (derecha, respetando terraza adosada)
      for (let i = 0; i < placed.rightSlots.length; i += 1) {
        const s = placed.rightSlots[i];
        expect(s.xLeft).toBeGreaterThanOrEqual(
          SCENE_VIEWBOX.rightZoneWithTerraza.xMin - 0.1
        );
        expect(s.xRight).toBeLessThanOrEqual(
          SCENE_VIEWBOX.rightZoneWithTerraza.xMax + 0.1
        );
        if (i > 0) {
          expect(s.xLeft).toBeGreaterThan(placed.rightSlots[i - 1].xRight);
        }
      }

      // Verificar Zona 5 (primer plano: banca y mascotas) sin solaparse entre sí ni con la puerta central (x: 217..243)
      const [bench, dog] = placed.foregroundSlots;
      expect(bench.xRight).toBeLessThan(217);
      expect(dog.xLeft).toBeGreaterThan(243);
      expect(bench.xRight).toBeLessThan(dog.xLeft);

      // Con 10 preferencias activas (caso realista Paso 3): aprovecha de borde a borde sin encoger innecesariamente
      const tenPrefsArch = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't-casa', label: 'Casa', category: 'tipo', priority: 'ideal' },
        { id: 'p1', label: 'Parques y áreas verdes', category: 'conectividad', priority: 'ideal' },
        { id: 'p2', label: 'Cerca del metro', category: 'conectividad', priority: 'ideal' },
        { id: 'p3', label: 'Cerca de colegios', category: 'conectividad', priority: 'opcional' },
        { id: 'p4', label: 'Estacionamiento propio', category: 'conectividad', priority: 'ideal' },
        { id: 'p5', label: 'Jardín o patio propio', category: 'exterior', priority: 'ideal' },
        { id: 'p6', label: 'Piscina', category: 'exterior', priority: 'opcional' },
        { id: 'p7', label: 'Cafés y vida de barrio', category: 'conectividad', priority: 'ideal' },
        { id: 'p8', label: 'Supermercados y comercio', category: 'conectividad', priority: 'ideal' },
        { id: 'p9', label: 'Vista a la cordillera', category: 'exterior', priority: 'ideal' },
        { id: 'p10', label: 'Pet-friendly / mascotas', category: 'exterior', priority: 'ideal' },
      ]);
      const placed10 = computeSceneSlotPlacements(tenPrefsArch);
      expect(placed10.leftSlots.length).toBe(4);
      expect(placed10.rightSlots.length).toBe(4);
      // Cobertura de borde a borde (izquierda < 20, derecha > 435)
      expect(placed10.leftSlots[0].xLeft).toBeLessThan(20);
      expect(placed10.rightSlots[placed10.rightSlots.length - 1].xRight).toBeGreaterThan(435);
      for (let i = 1; i < placed10.leftSlots.length; i += 1) {
        expect(placed10.leftSlots[i].xLeft).toBeGreaterThan(
          placed10.leftSlots[i - 1].xRight + 2
        );
      }
      for (let i = 1; i < placed10.rightSlots.length; i += 1) {
        expect(placed10.rightSlots[i].xLeft).toBeGreaterThan(
          placed10.rightSlots[i - 1].xRight + 2
        );
      }
    });

    it('computePreferencesSignature permanece estable ante cambios no-preferencia y cambia ante cualquier ajuste de preferencias', () => {
      const archA = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't1', label: 'Departamento', category: 'tipo', priority: 'ideal' },
        { id: 'u1', label: 'Las Condes', category: 'ubicacion', priority: 'ideal' },
        { id: 'e1', label: 'Piscina', category: 'exterior', priority: 'opcional' },
      ]);
      const archASaved = { ...archA, isSaved: true };
      expect(computePreferencesSignature(archA)).toBe(
        computePreferencesSignature(archASaved)
      );

      // Cambiar prioridad de un extra o agregar una comuna sí altera la huella
      const archB = syncArchetypeFromTags(INITIAL_ARCHETYPE, [
        { id: 't1', label: 'Departamento', category: 'tipo', priority: 'ideal' },
        { id: 'u1', label: 'Las Condes', category: 'ubicacion', priority: 'ideal' },
        { id: 'e1', label: 'Piscina', category: 'exterior', priority: 'ideal' },
      ]);
      expect(computePreferencesSignature(archA)).not.toBe(
        computePreferencesSignature(archB)
      );
    });
  });
});

