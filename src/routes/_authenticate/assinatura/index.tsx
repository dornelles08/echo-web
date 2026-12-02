import {
	createFileRoute,
	useNavigate,
	useSearch,
} from "@tanstack/react-router";
import { useState } from "react";
import { useBillingActions } from "@/hooks/useBillingActions";
import { usePlans } from "@/hooks/usePlans";
import { useSubscription } from "@/hooks/useSubscription";
import { useUserLimits } from "@/hooks/useUserLimits";
import { getApiErrorMessage } from "@/lib/api-error";
import type { Plan, Subscription } from "@/types/billing";

import { EmptyState } from "./-components/EmptyState";
import { PaymentsHistory } from "./-components/PaymentsHistory";
import { SubscriptionActions } from "./-components/SubscriptionActions";
import { SubscriptionSummary } from "./-components/SubscriptionSummary";
import { UsageSummary } from "./-components/UsageSummary";

export const Route = createFileRoute("/_authenticate/assinatura/")({
	component: AssinaturaPage,
	validateSearch: (search: Record<string, unknown>) => ({
		checkout: search.checkout as string | undefined,
	}),
});

function AssinaturaPage() {
	const navigate = useNavigate();
	const { checkout } = useSearch({
		from: "/_authenticate/assinatura/",
	});

	const { data: subscription, isLoading: isSubscriptionLoading } =
		useSubscription();
	const { data: plans, isLoading: isPlansLoading } = usePlans();
	const { user, isLoading: isLimitsLoading } = useUserLimits();

	const {
		createCheckout,
		changePlan,
		cancelSubscription,
		reactivateSubscription,
		createPortalSession,
	} = useBillingActions();

	const [checkoutStatus, setCheckoutStatus] = useState<
		"idle" | "success" | "cancel" | "confirming"
	>("idle");
	const [error, setError] = useState<string | null>(null);

	const isLoading = isSubscriptionLoading || isPlansLoading || isLimitsLoading;

	if (isLoading) {
		return (
			<div className="min-h-screen flex items-center justify-center bg-background">
				<div className="flex flex-col items-center gap-4">
					<div className="w-10 h-10 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
					<p className="text-muted-foreground">Carregando assinatura...</p>
				</div>
			</div>
		);
	}

	// Tratamento do retorno do checkout (T7.4)
	if (checkout === "success" && checkoutStatus === "idle") {
		setCheckoutStatus("confirming");
		void (async () => {
			try {
				// Não confia apenas no parâmetro da URL: o status será refletido
				// na próxima consulta de useSubscription (invalidada pelo hook)
			} catch {
				// ignorar
			}
			setCheckoutStatus("success");
		})();
	}

	if (checkout === "cancel" && checkoutStatus === "idle") {
		setCheckoutStatus("cancel");
	}

	const hasSubscription = !!subscription?.plan;
	const showPendingConfirmation =
		checkoutStatus === "confirming" || checkoutStatus === "success";

	if (!hasSubscription) {
		return (
			<div className="min-h-full bg-background">
				<div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-8 pb-12">
					<div className="mb-8">
						<h1 className="text-3xl font-bold mb-2">Assinatura e cobranças</h1>
						<p className="text-muted-foreground">
							Gerencie seu plano, faturas e meios de pagamento.
						</p>
					</div>

					<EmptyState
						title="Você ainda não tem uma assinatura"
						description="Escolha um plano para começar a usar todos os recursos do Echo."
						actionLabel="Ver planos"
						onAction={() =>
							navigate({ to: "/plans", search: { plan: undefined } })
						}
					/>
				</div>
			</div>
		);
	}

	if (!subscription || !user || !plans) {
		return (
			<div className="min-h-screen flex items-center justify-center bg-background">
				<p className="text-muted-foreground">
					Erro ao carregar dados da assinatura
				</p>
			</div>
		);
	}

	const currentPlan: Plan | null = subscription.plan ?? null;

	const handleCheckout = async (planId: string) => {
		const plan = plans.find((p) => p.id === planId);
		if (!plan) return;

		const origin = window.location.origin;
		const successUrl = `${origin}/assinatura?checkout=success`;
		const cancelUrl = `${origin}/assinatura?checkout=cancel`;

		try {
			const { checkoutUrl } = await createCheckout.mutateAsync({
				planId,
				successUrl,
				cancelUrl,
			});

			// Redireciona para o checkout do Stripe na mesma aba
			window.location.href = checkoutUrl;
		} catch (err) {
			setError(getApiErrorMessage(err));
		}
	};

	const handleChangePlan = async (planId: string) => {
		setError(null);
		try {
			await changePlan.mutateAsync({ planId });
		} catch (err) {
			setError(getApiErrorMessage(err));
		}
	};

	const handleCancel = async () => {
		setError(null);
		try {
			await cancelSubscription.mutateAsync();
		} catch (err) {
			setError(getApiErrorMessage(err));
		}
	};

	const handleReactivate = async () => {
		setError(null);
		try {
			await reactivateSubscription.mutateAsync();
		} catch (err) {
			setError(getApiErrorMessage(err));
		}
	};

	const handleOpenPortal = async () => {
		setError(null);
		try {
			const { portalUrl } = await createPortalSession.mutateAsync({
				returnUrl: `${window.location.origin}/assinatura`,
			});
			window.location.href = portalUrl;
		} catch (err) {
			setError(getApiErrorMessage(err));
		}
	};

	return (
		<div className="min-h-full bg-background">
			<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 pb-12">
				<div className="mb-8">
					<h1 className="text-3xl font-bold mb-2">Assinatura e cobranças</h1>
					<p className="text-muted-foreground">
						Gerencie seu plano, faturas e meios de pagamento.
					</p>
				</div>

				{error && (
					<div
						className="mb-6 rounded-lg border border-destructive/50 bg-destructive/50 p-4"
						role="alert"
					>
						<p className="text-sm text-destructive">{error}</p>
					</div>
				)}

				{showPendingConfirmation && (
					<output className="mb-6 rounded-lg border border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-950/10 p-4">
						<p className="text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
							<span
								className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"
								aria-hidden="true"
							/>
							Aguardando confirmação do pagamento...
						</p>
						<p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
							Consultaremos o status da sua assinatura automaticamente.
						</p>
					</output>
				)}

				{checkoutStatus === "cancel" && (
					<output className="mb-6 rounded-lg border border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/10 p-4">
						<p className="text-sm text-amber-700 dark:text-amber-300">
							O checkout foi cancelado. Nenhuma cobrança foi realizada.
						</p>
					</output>
				)}

				<div className="grid gap-6 md:grid-cols-12">
					{/* Resumo da assinatura (T7.1) */}
					<div className="md:col-span-8 lg:col-span-9">
						<SubscriptionSummary subscription={subscription} />
						<UsageSummary user={user} />
						<PaymentsHistory />
					</div>

					{/* Ações de assinatura (T7.5) */}
					<div className="md:col-span-4 lg:col-span-3">
						<SubscriptionActions
							subscription={subscription}
							currentPlan={currentPlan}
							plans={plans}
							onCheckout={handleCheckout}
							onChangePlan={handleChangePlan}
							onCancel={handleCancel}
							onReactivate={handleReactivate}
							onOpenPortal={handleOpenPortal}
						/>
					</div>
				</div>
			</div>
		</div>
	);
}
