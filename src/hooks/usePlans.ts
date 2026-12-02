import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api";
import type { Plan } from "@/types/billing";

export const usePlans = () => {
	return useQuery<Plan[]>({
		queryKey: ["plans"],
		queryFn: async () => {
			const response = await api.get("/plans");

			return response.data.plans;
		},
		staleTime: 1000 * 60 * 5,
	});
};
