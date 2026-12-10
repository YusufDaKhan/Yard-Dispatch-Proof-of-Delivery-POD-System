import { ProblemDetails } from '../types/dispatch';

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'https://localhost:7034/api';

export class ApiError extends Error {
  status: number;
  problem?: ProblemDetails;

  constructor(message: string, status: number, problem?: ProblemDetails) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.problem = problem;
  }
}

export async function apiFetch<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!response.ok) {
    let problem: ProblemDetails | undefined;
    try {
      problem = (await response.json()) as ProblemDetails;
    } catch {
      // Non-JSON error body
    }

    const validationSummary = problem?.errors
      ? Object.values(problem.errors).flat().join(' ')
      : undefined;

    const message =
      validationSummary ||
      problem?.detail ||
      problem?.title ||
      `Request failed with status ${response.status}`;

    throw new ApiError(message, response.status, problem);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}