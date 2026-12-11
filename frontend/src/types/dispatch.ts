export type TicketStatus =
  | 'Created'
  | 'Assigned'
  | 'InTransit'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned'
  | 'Rescheduled';

export interface DeliveryTicketDTO {
  id: number;
  deliveryAddress: string;
  customerInfo: string;
  vehicleId: number | null;
  status: TicketStatus;
  dispatchOrderNumber: string;
}

export interface PodRecordDTO {
  id: number;
  proofOfDelivery: string;
  receivedBy: string;
  receivedSignature: string | null;
  receivedDate: string;
  notes: string | null;
  deliveryTicketId: number;
}

export interface TicketItemDTO {
  id: number;
  itemName: string;
  quantity: number;
  weightKg: number;
  deliveryTicketId: number;
}

export interface Vehicle {
  id: number;
  licensePlate: string;
  driverName: string;
  notes: string | null;
  maxLoadCapacityKg: number;
  deliveryTickets?: DeliveryTicketDTO[];
}

export interface VehicleManifestDTO {
  vehicleId: number;
  licensePlate: string;
  driverName: string | null;
  maxLoadCapacityKg: number;
  activeAssignedWeightKg: number;
  remainingCapacityKg: number;
  activeTicketCount: number;
  activeTickets: DeliveryTicketDTO[];
}

export interface TicketFilters {
  status?: TicketStatus;
  vehicleId?: number;
  search?: string;
}

export interface CreatePodRequest {
  deliveryTicketId: number;
  proofOfDelivery: string;
  receivedBy: string;
  receivedSignature?: string | null;
  receivedDate: string;
  notes?: string | null;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[]>;
  traceId?: string;
}