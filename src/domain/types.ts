/** Paleta de una residencia: fondo suave, acento y tinta (texto con contraste suficiente). */
export interface ResidenceColor {
  soft: string;
  strong: string;
  ink: string;
}

export interface Residence {
  id: string;
  name: string;
  /** Código de 2 letras para la insignia (único). */
  short: string;
  color: ResidenceColor;
}

export type CategoryId =
  | 'bolsas-medicacion'
  | 'frio'
  | 'panales'
  | 'batidos'
  | 'tarjetas'
  | 'encargos-generales'
  | 'otros';

export interface Category {
  id: CategoryId;
  label: string;
}

/** pendiente es el único estado "abierto"; el resto son finales (reversibles editando). */
export type TaskStatus = 'pendiente' | 'completada' | 'cancelada';

export type Priority = 'normal' | 'alta';

/** Fecha civil sin hora, formato YYYY-MM-DD, en hora de España. */
export type DateKey = string;

export interface StatusChange {
  status: TaskStatus;
  /** ISO 8601 */
  at: string;
}

export interface Task {
  id: string;
  residenceId: string;
  categoryId: CategoryId;
  title: string;
  status: TaskStatus;
  priority: Priority;
  /** Día al que pertenece la tarea. Si sigue pendiente después, está atrasada. */
  dueDate: DateKey;
  notes?: string;
  /** ISO 8601 */
  createdAt: string;
  /** ISO 8601. Última modificación. */
  updatedAt: string;
  /** ISO 8601. Momento en que se completó. */
  completedAt?: string;
  /** Historial de estados, el primero es la creación. Nunca se reescribe. */
  statusHistory: StatusChange[];
}

/** Una tarea es solo del día en que se crea; nada se repite. */
export interface NewTask {
  residenceId: string;
  categoryId: CategoryId;
  title: string;
}

/** Campos editables de una tarea existente. */
export interface TaskEdit {
  title: string;
  residenceId: string;
  categoryId: CategoryId;
  priority: Priority;
  status: TaskStatus;
  notes?: string | undefined;
}
