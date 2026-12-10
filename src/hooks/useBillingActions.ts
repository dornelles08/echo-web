import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AxiosError } from "axios";

import { api } from "@/lib/api";
import { getApiErrorMessage } from "@/lib/api-error";
import type { CheckoutResponse, PortalSessionResponse } from "@/types/billing";
import { subscriptionQueryKey } from "./useSubscription";

interface CreateCheckoutInput {
	planId: string;
	successUrl: string;
	cancelUrl: string;
}

interface ChangePlanInput {
	planId: string;
}

interface PortalSessionInput {
	returnUrl: string;
}

interface RetryPaymentResponse {
	action: "activated" | "needs_checkout" | "error";
	subscriptionId: string;
	status: string;
	planId: string | null;
	planName: string | null;
	checkoutUrl: string | null;
	message: string;
}

export function useBillingActions() {
	const queryClient = useQueryClient();

	const createCheckout = useMutation<
		CheckoutResponse,
		AxiosError,
		CreateCheckoutInput
	>({
		mutationFn: async ({ planId, successUrl, cancelUrl }) => {
			const response = await api.post<CheckoutResponse>(
				"/me/subscription/checkout",
				{ planId, successUrl, cancelUrl },
			);
			return response.data;
		},
		onMutate: async () => {
			await queryClient.cancelQueries({ queryKey: subscriptionQueryKey });
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: subscriptionQueryKey });
			await queryClient.invalidateQueries({ queryKey: ["plans"] });
		},
		onError: (error) => {
			throw new Error(getApiErrorMessage(error));
		},
	});

	const retryPayment = useMutation<
		RetryPaymentResponse,
		AxiosError,
		void
	>({
		mutationFn: async () => {
			const response = await api.post<RetryPaymentResponse>(
				"/me/subscription/retry-payment",
				{},
			);
			return response.data;
		},
		onMutate: async () => {
			await queryClient.cancelQueries({ queryKey: subscriptionQueryKey });
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: subscriptionQueryKey });
			await queryClient.invalidateQueries({ queryKey: ["plans"] });
		},
		onError: (error) => {
			throw new Error(getApiErrorMessage(error));
		},
	});

	const changePlan = useMutation<void, AxiosError, ChangePlanInput>({
		mutationFn: async ({ planId }) => {
			await api.post("/me/subscription/change-plan", { planId });
		},
		onMutate: async () => {
			await queryClient.cancelQueries({ queryKey: subscriptionQueryKey });
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: subscriptionQueryKey });
			await queryClient.invalidateQueries({ queryKey: ["plans"] });
		},
		onError: (error) => {
			throw new Error(getApiErrorMessage(error));
		},
	});

	const cancelSubscription = useMutation<void, AxiosError, void>({
		mutationFn: async () => {
			await api.post("/me/subscription/cancel");
		},
		onMutate: async () => {
			await queryClient.cancelQueries({ queryKey: subscriptionQueryKey });
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: subscriptionQueryKey });
			await queryClient.invalidateQueries({ queryKey: ["plans"] });
		},
		onError: (error) => {
			throw new Error(getApiErrorMessage(error));
		},
	});

	const reactivateSubscription = useMutation<void, AxiosError, void>({
		mutationFn: async () => {
			await api.post("/me/subscription/reactivate");
		},
		onMutate: async () => {
			await queryClient.cancelQueries({ queryKey: subscriptionQueryKey });
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: subscriptionQueryKey });
			await queryClient.invalidateQueries({ queryKey: ["plans"] });
		},
		onError: (error) => {
			throw new Error(getApiErrorMessage(error));
		},
	});

	const createPortalSession = useMutation<
		PortalSessionResponse,
		AxiosError,
		PortalSessionInput
	>({
		mutationFn: async ({ returnUrl }) => {
			const response = await api.post<PortalSessionResponse>(
				"/me/subscription/payment-method-change",
				{ returnUrl },
			);
			return response.data;
		},
		onMutate: async () => {
			await queryClient.cancelQueries({ queryKey: subscriptionQueryKey });
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: subscriptionQueryKey });
		},
		onError: (error) => {
			throw new Error(getApiErrorMessage(error));
		},
	});

	return {
		createCheckout,
		changePlan,
		cancelSubscription,
		reactivateSubscription,
		createPortalSession,
		retryPayment,
	};
}
