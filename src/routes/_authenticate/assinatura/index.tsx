import {
	createFileRoute,
	useNavigate,
	useSearch,
} from "@tanstack/react-router";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useState } from "react";
import { PlanComparisonModal } from "@/components/plan-comparison-modal";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/context/ToastContext";
import { useBillingActions } from "@/hooks/useBillingActions";
import { usePlans } from "@/hooks/usePlans";
import { useSubscription } from "@/hooks/useSubscription";
import { useUserLimits } from "@/hooks/useUserLimits";
import { getApiErrorMessage } from "@/lib/api-error";
import { logError, logEvent } from "@/lib/logger";
import type { Plan } from "@/types/billing";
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
		retryPayment,
		cancelSubscription,
		reactivateSubscription,
		createPortalSession,
	} = useBillingActions();

	const { showToast } = useToast();

	const [checkoutStatus, setCheckoutStatus] = useState<
		"idle" | "success" | "cancel" | "confirming"
	>("idle");
	const [error, setError] = useState<string | null>(null);
	const [confirmChangePlan, setConfirmChangePlan] = useState<Plan | null>(null);
	const [resolvePaymentOpen, setResolvePaymentOpen] = useState(false);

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

	const hasSubscription = !!subscription;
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
							navigate({
								to: "/plans",
								search: { plan: undefined, checkout: undefined },
							})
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

	const status = subscription.status;
	const _isActive = status === "ACTIVE";
	const isPending = status === "PENDING" || status === "INCOMPLETE";

	// Verificar se checkout pendente está expirado (24h)
	const checkoutExpirationDate = subscription
		? subscription.checkoutExpiresAt
			? new Date(subscription.checkoutExpiresAt)
			: new Date(subscription.createdAt)
		: null;
	const hoursPending = checkoutExpirationDate
		? (Date.now() - checkoutExpirationDate.getTime()) / (1000 * 60 * 60)
		: 0;
	const isCheckoutOverdue = isPending && hoursPending >= 24;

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

	const handleChangePlan = (planId: string) => {
		const plan = plans.find((p) => p.id === planId);
		if (!plan) return;
		setError(null);
		setConfirmChangePlan(plan);
	};

	const handleConfirmChangePlan = async (planId: string) => {
		setError(null);
		setConfirmChangePlan(null);
		try {
			await changePlan.mutateAsync({ planId });
			showToast(
				"Plano alterado com sucesso. O novo preço vale a partir do próximo ciclo.",
				"success",
			);
		} catch (err) {
			setError(getApiErrorMessage(err));
		}
	};

	const handleResolvePayment = async () => {
		setResolvePaymentOpen(false);
		if (!subscription) return;

		await logEvent("payment_retry", {
			planId: subscription.plan?.id,
			planName: subscription.plan?.name,
			fromPlan: user.plan?.id,
			fromPlanName: user.plan?.name,
		});

		try {
			const result = await retryPayment.mutateAsync();

			if (result.action === "activated") {
				setError(null);
				window.location.reload();
				return;
			}

			if (result.action === "needs_checkout" && result.checkoutUrl) {
				window.location.href = result.checkoutUrl;
				return;
			}

			setError(result.message || "Não foi possível resolver o pagamento.");
		} catch (err) {
			await logError(err, {
				action: "payment_retry",
				planId: subscription.plan?.id,
				planName: subscription.plan?.name,
			});
			setError(getApiErrorMessage(err));
		}
	};

	const handleCloseResolvePayment = () => {
		setResolvePaymentOpen(false);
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

				{/* Alerta visual de processamento (PENDING < 24h) */}
				{isPending && !isCheckoutOverdue && (
					<div className="mb-6 rounded-lg p-4 border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-950/10">
						<div className="flex flex-col items-center text-center py-4">
							<div className="w-12 h-12 rounded-full border-4 border-emerald-200 border-t-emerald-500 animate-spin mb-3" />
							<h3 className="font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
								Assinatura sendo processada
							</h3>
							<p className="text-sm text-emerald-600 dark:text-emerald-400 max-w-xs">
								Aguarde a confirmação do pagamento. Você será notificado quando
								a ativação for concluída.
							</p>
						</div>
					</div>
				)}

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

				{/* Alerta de suporte para checkout pendente há mais de 24h */}
				{isCheckoutOverdue && (
					<Dialog open onOpenChange={handleCloseResolvePayment}>
						<DialogContent className="max-w-md">
							<DialogHeader>
								<DialogTitle className="flex items-center justify-between gap-2">
									<AlertCircle className="w-5 h-5 text-destructive" />
									Pagamento pendente há mais de 24 horas
								</DialogTitle>
							</DialogHeader>
							<DialogDescription className="pt-2">
								Seu checkout está pendente há mais de 24 horas. Tente novamente
								ou entre em contato com o suporte.
							</DialogDescription>
							<div className="flex flex-col gap-3 pt-6">
								<Button
									onClick={handleResolvePayment}
									className="w-full bg-destructive hover:bg-destructive/90 text-destructive-foreground"
								>
									Tentar pagamento novamente
								</Button>
								<Button
									variant="outline"
									onClick={handleCloseResolvePayment}
									className="w-full"
								>
									Fechar
								</Button>
							</div>
						</DialogContent>
					</Dialog>
				)}

				{/* Modal de resolução de pagamento pendente */}
				{isPending && !isCheckoutOverdue && resolvePaymentOpen && (
					<Dialog open onOpenChange={handleCloseResolvePayment}>
						<DialogContent className="max-w-md text-center">
							<DialogHeader>
								<DialogTitle className="flex items-center justify-center gap-2">
									<RefreshCw className="w-8 h-8 text-emerald-600" />
									Resolver pagamento
								</DialogTitle>
								<DialogDescription className="pt-2">
									Seu pagamento está pendente. Deseja tentar criar um novo
									checkout para o plano {subscription?.plan?.name}?
								</DialogDescription>
							</DialogHeader>
							<div className="flex flex-col gap-3 pt-6">
								<Button
									onClick={handleResolvePayment}
									className="w-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
								>
									Tentar pagamento novamente
								</Button>
								<Button
									variant="outline"
									onClick={handleCloseResolvePayment}
									className="w-full"
								>
									Cancelar
								</Button>
							</div>
						</DialogContent>
					</Dialog>
				)}

				{/* Modal de confirmação de upgrade/downgrade */}
				{currentPlan && confirmChangePlan && (
					<PlanComparisonModal
						isOpen={!!confirmChangePlan}
						onClose={() => setConfirmChangePlan(null)}
						currentPlan={currentPlan}
						selectedPlan={confirmChangePlan}
						onConfirm={handleConfirmChangePlan}
					/>
				)}
			</div>
		</div>
	);
}
