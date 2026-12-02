import { z } from "zod";

export const checkoutSubscriptionBodySchema = z.object({
	planId: z.string().uuid("Plano inválido"),
	successUrl: z.string().url("URL de retorno inválida"),
	cancelUrl: z.string().url("URL de cancelamento inválida"),
});

export type CheckoutSubscriptionBody = z.infer<
	typeof checkoutSubscriptionBodySchema
>;

export const changePlanBodySchema = z.object({
	planId: z.string().uuid("Plano inválido"),
});

export type ChangePlanBody = z.infer<typeof changePlanBodySchema>;

export const paymentMethodChangeBodySchema = z.object({
	returnUrl: z.string().url("URL de retorno inválida"),
});

export type PaymentMethodChangeBody = z.infer<
	typeof paymentMethodChangeBodySchema
>;

export const listPaymentsQuerySchema = z.object({
	page: z.coerce.number().int().min(1).optional().default(1),
	perPage: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
