import { apiFetch } from './client';
import { Vehicle, VehicleManifestDTO } from '../types/dispatch';

export async function getVehicles(): Promise<Vehicle[]> {
  return apiFetch<Vehicle[]>('/Vehicles');
}

export async function getVehicleById(id: number): Promise<Vehicle> {
  return apiFetch<Vehicle>(`/Vehicles/${id}`);
}

export async function getVehicleManifest(vehicleId: number): Promise<VehicleManifestDTO> {
  return apiFetch<VehicleManifestDTO>(`/Vehicles/${vehicleId}/manifest`, {
    method: 'GET',
  });
}

export async function createVehicle(payload: Omit<Vehicle, 'id' | 'deliveryTickets'>): Promise<Vehicle> {
  return apiFetch<Vehicle>('/Vehicles', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateVehicle(vehicle: Vehicle): Promise<void> {
  return apiFetch<void>(`/Vehicles/${vehicle.id}`, {
    method: 'PUT',
    body: JSON.stringify(vehicle),
  });
}