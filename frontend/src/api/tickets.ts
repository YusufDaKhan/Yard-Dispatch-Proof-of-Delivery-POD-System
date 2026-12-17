import { apiFetch } from "./client";
import {
  DeliveryTicketDTO,
  TicketFilters,
  TicketItemDTO,
} from "../types/dispatch";

export async function getTickets(
  filters?: TicketFilters,
): Promise<DeliveryTicketDTO[]> {
  const params = new URLSearchParams();
  if (filters?.status) params.append("status", filters.status);
  if (filters?.vehicleId !== undefined) {
    params.append("vehicleId", filters.vehicleId.toString());
  }
  if (filters?.search?.trim()) {
    params.append("search", filters.search.trim());
  }

  const queryString = params.toString();
  const path = queryString
    ? `/DeliveryTickets?${queryString}`
    : "/DeliveryTickets";
  return apiFetch<DeliveryTicketDTO[]>(path);
}

export async function getTicketById(id: string): Promise<DeliveryTicketDTO> {
  return apiFetch<DeliveryTicketDTO>(`/DeliveryTickets/${id}`);
}

export async function getTicketItems(
  ticketId: string,
): Promise<TicketItemDTO[]> {
  return apiFetch<TicketItemDTO[]>(`/DeliveryTickets/${ticketId}/items`);
}

export async function createTicket(
  payload: Omit<DeliveryTicketDTO, "id" | "dispatchOrderNumber">,
): Promise<DeliveryTicketDTO> {
  return apiFetch<DeliveryTicketDTO>("/DeliveryTickets", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTicket(ticket: DeliveryTicketDTO): Promise<void> {
  return apiFetch<void>(`/DeliveryTickets/${ticket.id}`, {
    method: "PUT",
    body: JSON.stringify(ticket),
  });
}

export async function createTicketItem(
  payload: Omit<TicketItemDTO, "id">,
): Promise<TicketItemDTO> {
  return apiFetch<TicketItemDTO>("/TicketItems", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
