import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";
import type { Payment } from "@/types/billing";

export const subscriptionPaymentsQueryKey = (page: number, perPage: number) =>
	["subscription", "payments", page, perPage] as const;

export interface ListPaymentsResponse {
	payments: Payment[];
	total: number;
	page: number;
	perPage: number;
}

export function useSubscriptionPayments(page: number, perPage: number) {
	return useQuery<ListPaymentsResponse>({
		queryKey: subscriptionPaymentsQueryKey(page, perPage),
		queryFn: async () => {
			const response = await api.get<ListPaymentsResponse>(
				"/me/subscription/payments",
				{
					params: { page, perPage },
				},
			);
			return response.data;
		},
		staleTime: 1000 * 60,
	});
}
