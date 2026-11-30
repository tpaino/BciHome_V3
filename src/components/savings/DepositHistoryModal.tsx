import React, { useMemo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  PiggyBank,
  Plus,
  TrendingDown,
  Undo2,
} from 'lucide-react';
import { DepositRecord, FinancialEvent } from '../../types/app';
import { formatCLP, formatUF } from '../../utils/financialEngine';
import { ModalDialog } from '../common/ModalDialog';

export type SavingsMovementKind =
  | 'deposit'
  | 'surprise_income'
  | 'unexpected_expense';

export interface UnifiedSavingsMovement {
  id: string;
  kind: SavingsMovementKind;
  title: string;
  typeLabel: string;
  dateLabel: string;
  monthKey: string;
  monthLabel: string;
  signedAmountCLP: number;
  amountUF: number;
  sortTimestamp: number;
  isReversibleEvent: boolean;
}

export interface MonthlySavingsGroup {
  monthKey: string;
  monthLabel: string;
  subtotalCLP: number;
  subtotalUF: number;
  items: UnifiedSavingsMovement[];
}

const SPANISH_MONTHS = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const MONTH_NAME_TO_INDEX: Record<string, number> = {
  enero: 0,
  ene: 0,
  febrero: 1,
  feb: 1,
  marzo: 2,
  mar: 2,
  abril: 3,
  abr: 3,
  mayo: 4,
  may: 4,
  junio: 5,
  jun: 5,
  julio: 6,
  jul: 6,
  agosto: 7,
  ago: 7,
  septiembre: 8,
  sep: 8,
  octubre: 9,
  oct: 9,
  noviembre: 10,
  nov: 10,
  diciembre: 11,
  dic: 11,
};

function extractTimestampFromId(id: string): number {
  const match = id.match(/(\d{13})/);
  if (match) {
    const parsed = Number(match[1]);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
}

function resolveMonthMetadata(
  dateLabel: string,
  timestampMs: number
): { monthKey: string; monthLabel: string; sortKey: number } {
  const normalized = dateLabel
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  // Si la etiqueta incluye un mes explícito (ej. "Octubre 2026" o "15 Oct 2026")
  for (const [token, monthIdx] of Object.entries(MONTH_NAME_TO_INDEX)) {
    const regex = new RegExp(`\\b${token}\\b`);
    if (regex.test(normalized)) {
      const yearMatch = normalized.match(/\b(20\d{2})\b/);
      const year = yearMatch ? Number(yearMatch[1]) : 2026;
      const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
      return {
        monthKey,
        monthLabel: `${SPANISH_MONTHS[monthIdx]} ${year}`,
        sortKey: year * 100 + (monthIdx + 1),
      };
    }
  }

  // Usar fecha del timestamp si existe, o fecha actual del dispositivo
  const date = timestampMs > 0 ? new Date(timestampMs) : new Date();
  const year = date.getFullYear();
  const monthIdx = date.getMonth();
  const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;

  return {
    monthKey,
    monthLabel: `${SPANISH_MONTHS[monthIdx]} ${year}`,
    sortKey: year * 100 + (monthIdx + 1),
  };
}

/**
 * Unifica depósitos e imprevistos en una lista ordenada del más reciente al más antiguo.
 */
export function buildUnifiedSavingsMovements(
  deposits: DepositRecord[],
  events: FinancialEvent[],
  ufValueCLP: number
): UnifiedSavingsMovement[] {
  const safeUF = Math.max(1, ufValueCLP);
  const items: UnifiedSavingsMovement[] = [];

  deposits.forEach((dep, idx) => {
    const ts = extractTimestampFromId(dep.id);
    const { monthKey, monthLabel } = resolveMonthMetadata(dep.dateLabel, ts);
    const signedAmountCLP = Math.max(0, dep.amountCLP);
    items.push({
      id: dep.id,
      kind: 'deposit',
      title: dep.note || 'Depósito a mi ahorro',
      typeLabel: 'Depósito',
      dateLabel: dep.dateLabel || 'Hoy',
      monthKey,
      monthLabel,
      signedAmountCLP,
      amountUF: signedAmountCLP / safeUF,
      sortTimestamp: ts || 1_000_000 - idx,
      isReversibleEvent: false,
    });
  });

  events.forEach((ev, idx) => {
    const ts = extractTimestampFromId(ev.id);
    const { monthKey, monthLabel } = resolveMonthMetadata(ev.dateLabel, ts);
    const isPositive = ev.category === 'positive' || ev.type === 'income';
    const signedAmountCLP = isPositive
      ? Math.max(0, ev.amountCLP)
      : -Math.max(0, ev.amountCLP);

    items.push({
      id: ev.id,
      kind: isPositive ? 'surprise_income' : 'unexpected_expense',
      title:
        ev.title ||
        (isPositive ? 'Ingreso sorpresa' : 'Gasto inesperado'),
      typeLabel: isPositive ? 'Ingreso sorpresa' : 'Gasto inesperado',
      dateLabel: ev.dateLabel || 'Este mes',
      monthKey,
      monthLabel,
      signedAmountCLP,
      amountUF: Math.abs(signedAmountCLP) / safeUF,
      sortTimestamp: ts || 999_000 - idx,
      isReversibleEvent: true,
    });
  });

  return items.sort((a, b) => b.sortTimestamp - a.sortTimestamp);
}

/**
 * Agrupa los movimientos del ahorro por mes con subtotales en CLP y UF.
 */
export function groupSavingsMovementsByMonth(
  deposits: DepositRecord[],
  events: FinancialEvent[],
  ufValueCLP: number
): MonthlySavingsGroup[] {
  const safeUF = Math.max(1, ufValueCLP);
  const unified = buildUnifiedSavingsMovements(deposits, events, safeUF);
  const groupsMap = new Map<string, MonthlySavingsGroup>();

  for (const item of unified) {
    const existing = groupsMap.get(item.monthKey);
    if (existing) {
      existing.items.push(item);
      existing.subtotalCLP += item.signedAmountCLP;
      existing.subtotalUF = existing.subtotalCLP / safeUF;
    } else {
      groupsMap.set(item.monthKey, {
        monthKey: item.monthKey,
        monthLabel: item.monthLabel,
        subtotalCLP: item.signedAmountCLP,
        subtotalUF: item.signedAmountCLP / safeUF,
        items: [item],
      });
    }
  }

  return Array.from(groupsMap.values()).sort((a, b) =>
    b.monthKey.localeCompare(a.monthKey)
  );
}

interface DepositHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  deposits: DepositRecord[];
  events: FinancialEvent[];
  ufValueCLP: number;
  onRemoveEvent: (eventId: string) => void;
  onStartFirstDeposit: () => void;
}

export const DepositHistoryModal: React.FC<DepositHistoryModalProps> = ({
  isOpen,
  onClose,
  deposits,
  events,
  ufValueCLP,
  onRemoveEvent,
  onStartFirstDeposit,
}) => {
  const monthlyGroups = useMemo(
    () => groupSavingsMovementsByMonth(deposits, events, ufValueCLP),
    [deposits, events, ufValueCLP]
  );

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      title="Historial de ahorro"
      subtitle="Tus depósitos y ajustes agrupados por mes"
    >
      {monthlyGroups.length === 0 ? (
        <div className="py-5 px-2 text-center space-y-3.5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] flex items-center justify-center text-[var(--gray-semidark)]">
            <PiggyBank className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="bci-body font-bold text-[var(--gray-dark)]">
              Sin movimientos aún
            </p>
            <p className="bci-footnote text-[var(--gray-semidark)]">
              Cuando realices un depósito o registres un imprevisto, aparecerá
              ordenado aquí por mes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartFirstDeposit();
            }}
            className="bci-btn-primary w-full min-h-[50px]"
          >
            <Plus className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
            <span>Hacer mi primer depósito</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {monthlyGroups.map((group) => {
            const isPositiveSubtotal = group.subtotalCLP >= 0;
            return (
              <section
                key={group.monthKey}
                aria-label={group.monthLabel}
                className="space-y-2"
              >
                {/* Encabezado del mes con subtotal en CLP y UF */}
                <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[var(--border-card)]">
                  <h3 className="bci-secondary font-extrabold text-[var(--gray-dark)]">
                    {group.monthLabel}
                  </h3>
                  <div className="text-right shrink-0">
                    <span
                      className={`bci-footnote font-extrabold ${
                        isPositiveSubtotal
                          ? 'text-[var(--green-dark)]'
                          : 'text-[var(--red-normal)]'
                      }`}
                    >
                      {isPositiveSubtotal ? '+' : '-'}
                      {formatCLP(Math.abs(group.subtotalCLP))}
                    </span>
                    <span className="block bci-micro font-semibold text-[var(--gray-semidark)]">
                      {isPositiveSubtotal ? '+' : '-'}
                      {formatUF(Math.abs(group.subtotalUF), 1)}
                    </span>
                  </div>
                </div>

                {/* Lista de movimientos del mes */}
                <ul role="list" className="space-y-2 m-0 p-0 list-none">
                  {group.items.map((item) => {
                    const isExpense = item.kind === 'unexpected_expense';
                    const isSurprise = item.kind === 'surprise_income';
                    return (
                      <li
                        key={item.id}
                        className="rounded-2xl bg-[var(--surface-page)] border border-[var(--border-card)] px-3 py-2.5 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isExpense
                                ? 'bg-[var(--red-normal)] text-white'
                                : isSurprise
                                ? 'bg-[var(--blue-normal)] text-white'
                                : 'bg-[var(--green-normal)] text-white'
                            }`}
                          >
                            {isExpense ? (
                              <TrendingDown
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            ) : isSurprise ? (
                              <ArrowUpRight
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            ) : (
                              <ArrowDownLeft
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            )}
                          </div>

                          <div className="min-w-0">
                            <p className="bci-footnote font-bold text-[var(--gray-dark)] truncate">
                              {item.typeLabel}
                            </p>
                            <span className="block bci-micro font-semibold text-[var(--gray-semidark)] truncate">
                              {item.dateLabel}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="text-right">
                            <span
                              className={`block bci-footnote font-extrabold ${
                                isExpense
                                  ? 'text-[var(--red-normal)]'
                                  : 'text-[var(--green-dark)]'
                              }`}
                            >
                              {isExpense ? '-' : '+'}
                              {formatCLP(Math.abs(item.signedAmountCLP))}
                            </span>
                            <span className="block bci-micro font-semibold text-[var(--gray-semidark)]">
                              {isExpense ? '-' : '+'}
                              {formatUF(item.amountUF, 1)}
                            </span>
                          </div>

                          {item.isReversibleEvent && (
                            <button
                              type="button"
                              onClick={() => onRemoveEvent(item.id)}
                              aria-label={`Revertir ${item.typeLabel}`}
                              className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[var(--gray-semidark)] hover:text-[var(--red-normal)] hover:bg-white transition-colors cursor-pointer"
                            >
                              <Undo2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </ModalDialog>
  );
};
