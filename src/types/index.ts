export type UserRole = 'admin' | 'worker';

export interface User {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  phone?: string;
  active: boolean;
  workerCode?: string;
  linkedToAdmin?: boolean;
  linkedAdminUid?: string;
  hourlyRate?: number; // e.g. €15.00/h
  dailyRate?: number;  // e.g. €120.00/day
  isOfflineWorker?: boolean;
  notes?: string;
  createdAt?: string;
}

export interface PolygonPoint {
  lat: number;
  lng: number;
}

export interface GardenNotes {
  squareMeters: number;
  irrigationDetails: string;
  delicatePlants: string;
  gateCode: string;
  dogPresent: boolean;
  notes?: string;
  polygonPoints?: PolygonPoint[];
}

export type PaymentMethod = 'bonifico' | 'contanti' | 'pos_carta' | 'assegno' | 'riba_30_60' | 'altro';

export interface CantiereSite {
  id: string;
  name: string; // e.g. "Sede Viale Parioli", "Villa Monza"
  address: string;
  lat: number;
  lng: number;
  gardenNotes?: GardenNotes;
  createdAt?: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  lat: number;
  lng: number;
  gardenNotes: GardenNotes;
  preferredPaymentMethod?: PaymentMethod;
  vatOrTaxCode?: string;
  createdAt: string;
  cantieri?: CantiereSite[];
  color?: string; // Hex color code e.g. '#059669' for map pins, calendar cards & avatar
  active?: boolean; // If false, client is archived under "Clienti Passati"
}

export interface MaterialRequirement {
  itemId: string;
  name: string;
  qtyNeeded: number;
  unit: string;
}

export interface EquipmentRequirement {
  itemId: string;
  name: string;
  hoursUsed: number;
}

export type JobStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
export type JobPaymentStatus = 'pending' | 'partial' | 'paid' | 'unpaid';

export interface PaymentInstallment {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  notes?: string;
  createdAt?: string;
}

export type JobCostCategory =
  | 'benzina'
  | 'carburante'
  | 'sacchi'
  | 'smaltimento'
  | 'materiale'
  | 'attrezzatura'
  | 'noleggio'
  | 'manutenzione'
  | 'manodopera'
  | 'stipendio'
  | 'generale'
  | 'altro'
  | (string & {});

export interface EquipmentMaintenanceRecord {
  id: string;
  itemId: string;
  itemName: string;
  date: string; // YYYY-MM-DD
  description: string; // es. "Affilatura catena", "Cambio olio & filtro"
  cost?: number; // costo in €
  newHours?: number; // ore dopo reset/manutenzione
  jobId?: string; // Intervento collegato per addebito costo
  jobTitle?: string;
  notes?: string;
  createdAt: string;
}

export interface JobCostItem {
  id: string;
  category: JobCostCategory;
  name: string; // es. "Benzina tosaerba", "10 Sacchi verde", "Noleggio arieggiatore"
  amount: number; // costo in €
  quantity?: number;
  notes?: string;
  createdAt?: string;
}

export interface Job {
  id: string;
  clientId: string;
  clientName: string;
  clientAddress: string;
  cantiereId?: string;
  cantiereName?: string;
  clientPhone?: string;
  assignedWorkerId: string;
  assignedWorkerName: string;
  assignedWorkerIds?: string[];
  assignedWorkerNames?: string[];
  date: string; // YYYY-MM-DD
  timeSlot: string; // e.g. "08:30 - 12:30"
  status: JobStatus;
  title: string;
  description: string;
  notes?: string;
  materialsRequired: MaterialRequirement[];
  equipmentRequired?: EquipmentRequirement[];
  lat: number;
  lng: number;
  // Financial fields
  price?: number;
  costs?: JobCostItem[]; // Costi sostenuti per l'intervento (benzina, sacchi, ecc.)
  paymentStatus?: JobPaymentStatus;
  paymentMethod?: PaymentMethod;
  paidAmount?: number;
  installments?: PaymentInstallment[];
  // Gestione Intervento Generale / Periodico con saldo fine mese o fine interventi
  interventionType?: 'singolo' | 'generale';
  billingArrangement?: 'standard' | 'fine_mese_giornate' | 'fine_ciclo_interventi' | 'canone_fisso_mensile';
  frequency?: string; // es. personalizzato con date
  sessionsCount?: number; // es. numero uscite/giornate pianificate
  ratePerSession?: number; // tariffa concordata a singola giornata / uscita
  billingTermsNote?: string;
  pricingMode?: 'fixed' | 'per_session' | 'hourly'; // tariffa oraria, prezzo a uscita, canone fisso
  hourlyRate?: number; // tariffa oraria (€/h)
  estimatedHoursPerSession?: number; // stima ore per uscita
  plannedDates?: string[]; // elenco date scelte liberamente dall'utente
  completedDates?: string[]; // elenco date effettivamente completate per interventi periodici
  equipmentHoursApplied?: boolean;
  materialsDeducted?: boolean;
  // Gestione Lavori per Naturando (Provvigione concordata)
  isNaturando?: boolean;
  naturandoAmount?: number; // Importo concordato/comunicato a Naturando
  naturandoPercentage?: number; // Percentuale da riconoscere a Naturando (default 20%)
  naturandoPaid?: boolean; // Se la quota è stata saldata a Naturando
  naturandoPaidDate?: string;
}

export type InventoryCategory = 'equipment' | 'material';
export type InventoryUnit = 'pz' | 'kg' | 'lt' | 'sacchi' | 'rotoli';
export type EquipmentStatus = 'available' | 'maintenance';

export interface InventoryItem {
  id: string;
  name: string;
  category: InventoryCategory;
  quantity: number;
  unit: InventoryUnit;
  minThreshold: number;
  assignedToWorkerId: string | null;
  assignedWorkerName?: string;
  maintenanceIntervalHours: number; // e.g. every 50h
  currentUsageHours: number; // e.g. 48h
  status: EquipmentStatus;
  brand?: string;
  brandLogoUrl?: string;
  lastMaintenanceDate?: string;
  imageUrl?: string;
  appliedJobHours?: Record<string, number>;
  appliedJobQty?: Record<string, number>;
  maintenanceHistory?: EquipmentMaintenanceRecord[];
}

export interface MaterialUsed {
  itemId: string;
  name: string;
  qty: number;
  unit: string;
}

export interface WorkReport {
  id: string;
  jobId: string;
  jobTitle: string;
  clientId?: string;
  clientName: string;
  clientAddress: string;
  workerId: string;
  workerName: string;
  date: string;
  startTime: string; // "08:30"
  endTime: string;   // "12:15"
  totalHours: number;
  trackingType: 'timer' | 'manual';
  photosBefore: string[];
  photosAfter: string[];
  materialsUsed: MaterialUsed[];
  signatureDataUrl?: string;
  clientSigneeName?: string;
  clientNotes: string;
  adminNotes?: string;
  status: 'submitted' | 'approved';
  createdAt: string;
}

export interface ShoppingListItem {
  itemId: string;
  name: string;
  currentStock: number;
  minThreshold: number;
  neededForScheduledJobs: number;
  toOrder: number;
  unit: string;
  urgency: 'high' | 'medium';
}

export interface WeatherData {
  temp: number;
  condition: string;
  precipitationProbability: number;
  rainMm: number;
  windSpeed: number;
  isRaining: boolean;
  rainAlert: boolean;
  summary: string;
}

// EXPENSE & FINANCIAL RECORDS
export type ExpenseCategory = JobCostCategory;

export interface CompanyCostArea {
  id: string;
  name: string;
  subcategories: string[];
}

export interface ExpenseRecord {
  id: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  paymentMethod: PaymentMethod;
  recipientOrVendor?: string;
  notes?: string;
  status: 'pending' | 'paid';
  createdAt: string;
  jobId?: string;
  jobCostId?: string;
  clientId?: string;
  clientName?: string;
  isCompanyCost?: boolean;
  companyArea?: string;
  subcategory?: string;
}

export interface WorkerPayout {
  id: string;
  workerId: string;
  workerName: string;
  period: string; // e.g. "2026-10"
  totalHours: number;
  daysWorked: number;
  hourlyRate: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentDate?: string;
  status: 'pending' | 'paid';
  notes?: string;
  createdAt: string;
}

export type DayType = 'full' | 'half' | 'custom';

export interface WorkedDay {
  id: string;
  workerId: string;
  workerName: string;
  date: string; // YYYY-MM-DD
  dayType: DayType;
  hours?: number;
  dailyRate: number; // Tariffa giornaliera applicata (es. €90.00)
  amount: number; // Totale per la giornata (es. €90.00 o €45.00)
  cantiereName?: string;
  jobId?: string;
  notes?: string;
  paid?: boolean;
  createdAt: string;
}

// QUOTES (PREVENTIVI) & COMPANY PROFILE
export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'expired';

export type QuotePricingMode = 'lump_sum' | 'per_sqm' | 'unit_price';

export type QuoteDiscountType = 'none' | 'amount' | 'percent';

export type QuoteVatRate = 0 | 10 | 22;

export interface QuoteLineItem {
  id: string;
  description: string;
  pricingMode: QuotePricingMode;
  quantity?: number; // Superficie in mq (per_sqm) o quantità (unit_price)
  unitPrice: number; // Importo a corpo, prezzo €/mq o prezzo unitario
  total: number;
}

export interface Quote {
  id: string;
  number: string; // es. PREV-2026-001
  date: string; // YYYY-MM-DD
  validUntil?: string; // YYYY-MM-DD
  status: QuoteStatus;
  subject?: string;
  clientId?: string;
  clientName: string;
  clientAddress?: string;
  clientPhone?: string;
  clientEmail?: string;
  clientVatOrTaxCode?: string;
  cantiereId?: string;
  cantiereName?: string;
  clientSquareMeters?: number;
  items: QuoteLineItem[];
  subtotal: number;
  discountType: QuoteDiscountType;
  discountValue: number;
  discountAmount: number;
  taxableAmount: number;
  vatRate: QuoteVatRate;
  vatAmount: number;
  totalAmount: number;
  paymentMethod?: string;
  notes?: string;
  includeSignatureBox: boolean;
  convertedJobId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyProfile {
  companyName: string;
  address: string;
  vatOrTaxCode: string;
  phone: string;
  email: string;
  pec: string;
  iban: string;
}

export type AppTab =
  | 'dashboard'
  | 'map'
  | 'calendar'
  | 'workers'
  | 'clients'
  | 'inventory'
  | 'reports'
  | 'naturando'
  | 'payments'
  | 'quotes'
  | 'weather'
  | 'team';

