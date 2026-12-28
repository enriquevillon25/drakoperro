/** Representaciones serializables candidatas; no validan fechas/horas en ejecución. */
export interface CareDateV1 {
  readonly calendarDate: string;
}

export interface CareTimeV1 {
  readonly localTime: string;
}

export interface CareTimeZoneV1 {
  readonly zoneId: string;
}

export interface CareInstantV1 {
  readonly isoInstant: string;
}

/** RN-CS-04/45/63. Hora de tarea opcional; la zona pertenece al cuidado, no al viaje del teléfono. */
export interface CareScheduleV1 {
  readonly date: CareDateV1;
  readonly time: CareTimeV1 | null;
  readonly careZone: CareTimeZoneV1;
}

/** RN-CS-36/38/41. Intervalo entero positivo a validar; fin inclusive, sin materializar una serie infinita. */
export interface CareRecurrenceV1 {
  readonly every: number;
  readonly unit: 'days' | 'weeks' | 'months' | 'years';
  readonly end:
    Readonly<{ kind: 'unbounded' }> | Readonly<{ kind: 'through-date'; date: CareDateV1 }>;
}
