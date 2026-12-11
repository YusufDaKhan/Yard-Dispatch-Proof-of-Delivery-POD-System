import {apiFetch} from './client';
import {CreatePodRequest, PodRecordDTO} from '../types/dispatch';

export async function getPodRecords(): Promise<PodRecordDTO[]> {
    return apiFetch<PodRecordDTO[]>('/PodRecords');
}

export async function getPodRecordById(id: number): Promise<PodRecordDTO> {
    return apiFetch<PodRecordDTO>(`/PodRecords/${id}`);
}

export async function getPodByTicketId(ticketId: number): Promise<PodRecordDTO[]> {
    return apiFetch<PodRecordDTO[]>(`/DeliveryTickets/${ticketId}/pod`);
}

export async function createPodRecord(payload: CreatePodRequest): Promise<PodRecordDTO> {
    return apiFetch<PodRecordDTO>('/PodRecords', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}

export async function updatePodRecord(podRecord: PodRecordDTO): Promise<void> {
    return apiFetch<void>(`/PodRecords/${podRecord.id}`, {
        method: 'PUT',
        body: JSON.stringify(podRecord),
    });
}