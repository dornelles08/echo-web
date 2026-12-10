import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";
import type { Subscription } from "@/types/billing";

export const subscriptionQueryKey = ["subscription"] as const;

export function useSubscription() {
	return useQuery<Subscription>({
		queryKey: subscriptionQueryKey,
		queryFn: async () => {
			const response = await api.get<Subscription>("/me/subscription");
			return response.data;
		},
		staleTime: 1000 * 60,
	});
}
