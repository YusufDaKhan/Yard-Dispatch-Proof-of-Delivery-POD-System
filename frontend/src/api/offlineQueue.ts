import AsyncStorage from '@react-native-async-storage/async-storage'; 
import { ApiError } from './client';
import { updateTicket} from './tickets';
import { createPodRecord } from './pod';
import {
  DeliveryTicketDTO,
  CreatePodRequest,
} from '../types/dispatch';

export type QueuedMutation =
  | {
      id: string;
      type: 'UPDATE_TICKET';
      payload: DeliveryTicketDTO;
      queuedAt: string;
    }
  | {
      id: string;
      type: 'CREATE_POD';
      payload: CreatePodRequest;
      queuedAt: string;
    };

const QUEUE_STORAGE_KEY = '@micadispatch/offlineQueue';

export async function getQueue(): Promise<QueuedMutation[]> {
    const storedQueue = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
    if (storedQueue == null) {
        return [];
    }
    return JSON.parse(storedQueue);
}

export async function enqueueMutation(item: Omit<QueuedMutation, 'id' | 'queuedAt'>): Promise<void> {
    const queue = await getQueue();
    const newItem: QueuedMutation = {
        ...item, id: Date.now().toString(), queuedAt: new Date().toISOString()        
    } as QueuedMutation;
    queue.push(newItem);
    await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
}

export async function flushQueue(): Promise<{ synced: number; failed: number }> {
    const queue = await getQueue();
    if (queue.length === 0) {
        return { synced: 0, failed: 0 };
    }
    const remaining: QueuedMutation[] = [];
    let synced = 0;
    let failed = 0;

    for (const item of queue) {
        try {
            if (item.type === 'UPDATE_TICKET') {
                await updateTicket(item.payload);
            } else if (item.type === 'CREATE_POD') {
                await createPodRecord(item.payload);
            } 
            synced++;
        } catch (error) {
            if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
                // If it's a client error, we won't retry this mutation
                failed++;
            } else {
                // For other errors, we keep the mutation in the queue for retrying later
                remaining.push(item);
            }
        }
    }
    await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(remaining));
    return { synced, failed };
}