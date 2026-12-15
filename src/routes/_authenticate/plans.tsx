import {
	createFileRoute,
	useNavigate,
	useSearch,
} from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { PlanCard } from "@/components/plan-card";
import { PlanComparisonModal } from "@/components/plan-comparison-modal";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { useProfile } from "@/hooks/useAuth";
import { useBillingActions } from "@/hooks/useBillingActions";
import { usePlans } from "@/hooks/usePlans";
import { useSubscription } from "@/hooks/useSubscription";
import { getApiErrorMessage } from "@/lib/api-error";
import { logError, logEvent } from "@/lib/logger";
import type { Plan, Subscription } from "@/types/billing";

export const Route = createFileRoute("/_authenticate/plans")({
	component: PlansPage,
	validateSearch: (search: Record<string, unknown>) =>
		({
			plan: search.plan as string | undefined,
			checkout: search.checkout as string | undefined,
		}) as { plan?: string | undefined; checkout?: string | undefined },
});

function PlansPage() {
	const navigate = useNavigate();
	const { plan: selectedPlanId, checkout } = useSearch({
		from: "/_authenticate/plans",
	});
	const { data: plans, isLoading } = usePlans();
	const { data: user } = useProfile();
	const { data: subscription, isLoading: isSubscriptionLoading } =
		useSubscription();
	const [isModalOpen, setIsModalOpen] = useState(!!selectedPlanId);
	const [checkoutResult, setCheckoutResult] = useState<
		"success" | "cancel" | null
	>(null);
	const [resolvePaymentOpen, setResolvePaymentOpen] = useState(false);
	const [_error, setError] = useState<string | null>(null);

	const { createCheckout, changePlan, retryPayment } = useBillingActions();

	// Detecta retorno do checkout do Stripe na URL
	useEffect(() => {
		if (checkout === "success" || checkout === "cancel") {
			setCheckoutResult(checkout);
			navigate({
				to: "/plans",
				search: { plan: undefined, checkout: undefined },
			});
		}
	}, [checkout, navigate]);

	if (isLoading || isSubscriptionLoading) {
		return (
			<div className="min-h-screen flex items-center justify-center bg-background">
				<div className="flex flex-col items-center gap-4">
					<div className="w-12 h-12 border-4 border-emerald-500/30 border-t-emerald-500 rounded-full animate-spin" />
					<p className="text-muted-foreground">Carregando planos...</p>
				</div>
			</div>
		);
	}

	if (!plans || !user) {
		return (
			<div className="min-h-screen flex items-center justify-center bg-background">
				<p className="text-muted-foreground">Erro ao carregar dados</p>
			</div>
		);
	}

	const currentPlan = plans.find(({ id }) => id === user.plan?.id);
	const selectedPlan = plans.find(({ id }) => id === selectedPlanId);

	// Estado da subscription para controle de ações
	const status = (subscription as Subscription | undefined)?.status;
	const isActive = status === "ACTIVE";
	const isPending = status === "PENDING" || status === "INCOMPLETE";
	const isCanceled = status === "CANCELED";
	const isPastDue = status === "PAST_DUE";
	const isCancelAtPeriodEnd = status === "CANCEL_AT_PERIOD_END";

	// Plano Free: não há assinatura real no Stripe, então não há o que
	// alterar via change-plan. Apenas contratar novo plano via checkout.
	const isFreePlan =
		subscription?.provider === "free" ||
		subscription?.providerSubscriptionId?.startsWith("free-") ||
		subscription?.providerCustomerId === "free" ||
		user.plan?.id.toLowerCase().includes("free") ||
		user.plan?.name.toLowerCase().includes("free");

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

	// Mensagem informativa baseada no status
	let statusMessage: string | null = null;
	let statusType: "info" | "warning" | "error" = "info";

	if (!subscription) {
		// Sem subscription - permite contratar
		statusMessage = null;
	} else if (isCanceled) {
		statusMessage =
			"Sua assinatura foi cancelada. Você pode contratar um novo plano.";
		statusType = "info";
	} else if (isPastDue) {
		statusMessage =
			"Seu pagamento está em atraso. Regularize para continuar usando.";
		statusType = "warning";
	} else if (isCancelAtPeriodEnd) {
		statusMessage = "Sua assinatura será cancelada no fim do período atual.";
		statusType = "warning";
	} else if (isPending) {
		if (isCheckoutOverdue) {
			statusMessage =
				"Pagamento pendente há mais de 24 horas. Entre em contato com o suporte para resolver.";
			statusType = "error";
		} else {
			statusMessage =
				"Sua assinatura está sendo processada. Aguarde a confirmação do pagamento.";
			statusType = "info";
		}
	} else if (isActive) {
		statusMessage = `Seu plano atual é ${currentPlan?.name}.`;
		statusType = "info";
	}

	// Pode criar checkout novo quando não tem subscription, está cancelado
	// ou é plano Free (sem assinatura real no Stripe)
	const canCheckout = !subscription || isCanceled || isFreePlan;
	// Pode fazer change plan (upgrade/downgrade) quando está ativo e não é Free
	const canChangePlan = isActive && !isFreePlan;

	const _higherPlans = currentPlan
		? plans.filter(
				(p) =>
					p.monthlyMinutesLimit > currentPlan.monthlyMinutesLimit &&
					p.id !== currentPlan.id,
			)
		: [];
	const _lowerPlans = currentPlan
		? plans.filter(
				(p) =>
					p.monthlyMinutesLimit < currentPlan.monthlyMinutesLimit &&
					p.id !== currentPlan.id,
			)
		: [];

	const handleCheckoutPlan = async (planId: string) => {
		const plan = plans.find(({ id }) => id === planId);
		if (!plan) return;

		await logEvent("upgrade_confirm", {
			planId: plan.id,
			planName: plan.name,
			fromPlan: user.plan.id,
			fromPlanName: user.plan.name,
		});

		const origin = window.location.origin;
		const successUrl = `${origin}/plans?checkout=success`;
		const cancelUrl = `${origin}/plans?checkout=cancel`;

		try {
			const { checkoutUrl } = await createCheckout.mutateAsync({
				planId,
				successUrl,
				cancelUrl,
			});

			window.open(checkoutUrl, "_blank");

			setIsModalOpen(false);
			navigate({
				to: "/plans",
				search: { plan: undefined, checkout: undefined },
			});
		} catch (err) {
			await logError(err, {
				action: "checkout_confirm",
				planId: plan.id,
				planName: plan.name,
			});
			setIsModalOpen(false);
		}
	};

	const handleChangePlan = async (planId: string) => {
		const plan = plans.find(({ id }) => id === planId);
		if (!plan) return;

		await logEvent("upgrade_confirm", {
			planId: plan.id,
			planName: plan.name,
			fromPlan: user.plan.id,
			fromPlanName: user.plan.name,
		});

		try {
			await changePlan.mutateAsync({ planId });

			setIsModalOpen(false);
			navigate({
				to: "/plans",
				search: { plan: undefined, checkout: undefined },
			});
		} catch (err) {
			await logError(err, {
				action: "change_plan",
				planId: plan.id,
				planName: plan.name,
			});
			setIsModalOpen(false);
		}
	};

	const handlePlanAction = (planId: string) => {
		const plan = plans.find(({ id }) => id === planId);
		if (!plan) return;

		// Se for o mesmo plano, não há o que fazer
		if (user.plan?.id && plan.id === user.plan.id) {
			return;
		}

		if (canCheckout) {
			// Modo checkout (NONE ou CANCELED)
			navigate({
				to: "/plans",
				search: { plan: planId, checkout: undefined },
			});
			setIsModalOpen(true);
		} else if (canChangePlan) {
			// Modo change plan (ACTIVE)
			navigate({
				to: "/plans",
				search: { plan: planId, checkout: undefined },
			});
			setIsModalOpen(true);
		}
		// Caso contrário (PENDING, INCOMPLETE, PAST_DUE, CANCEL_AT_PERIOD_END):
		// bloqueado - não faz nada
	};

	const handleConfirmPlan = async (planId: string) => {
		const plan = plans.find(({ id }) => id === planId);
		if (!plan) return;

		if (canCheckout) {
			await handleCheckoutPlan(planId);
		} else if (canChangePlan) {
			await handleChangePlan(planId);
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
				// Recarrega a página para refletir o novo status
				window.location.reload();
				return;
			}

			if (result.action === "needs_checkout" && result.checkoutUrl) {
				window.open(result.checkoutUrl, "_blank");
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

	const handleCloseModal = () => {
		setIsModalOpen(false);
		navigate({
			to: "/plans",
			search: { plan: undefined, checkout: undefined },
		});
	};

	const handleGoToDashboard = () => {
		setCheckoutResult(null);
		navigate({ to: "/dashboard", search: { page: 1 } });
	};

	const sortedPlans = [...plans].sort(
		(a, b) => a.monthlyMinutesLimit - b.monthlyMinutesLimit,
	);

	const getStatusMessageClassName = (type: "info" | "warning" | "error") =>
		type === "error"
			? "mb-6 rounded-lg p-4 border-destructive/50 bg-destructive/50"
			: type === "warning"
				? "mb-6 rounded-lg p-4 border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/10"
				: "mb-6 rounded-lg p-4 border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-950/10";

	const getStatusTextClassName = (type: "info" | "warning" | "error") =>
		type === "error"
			? "text-sm text-destructive"
			: type === "warning"
				? "text-sm text-amber-700 dark:text-amber-300"
				: "text-sm text-emerald-700 dark:text-emerald-300";

	// Determinar se um plano está bloqueado para seleção
	const isPlanBlocked = (plan: Plan) => {
		if (user.plan?.id && plan.id === user.plan.id) return false; // mesmo plano
		if (canCheckout) return false; // pode contratar novo
		if (canChangePlan) return false; // pode fazer change plan
		return true; // bloqueado
	};

	return (
		<div className="min-h-full bg-background relative overflow-x-hidden">
			<div className="absolute inset-0 -z-10">
				<div className="absolute inset-0 bg-gradient-to-br from-emerald-50/50 via-background to-background dark:from-emerald-950/20 dark:via-background dark:to-background" />
				<div className="absolute top-0 right-0 w-[600px] h-[600px] bg-emerald-200/15 dark:bg-emerald-800/10 rounded-full blur-3xl" />
				<div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-coral-100/15 dark:bg-coral-950/10 rounded-full blur-3xl" />
			</div>

			<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8 pb-12">
				<div className="mb-12 text-center">
					<div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary text-sm text-muted-foreground mb-6">
						<Sparkles className="w-4 h-4 text-emerald-500" />
						Planos flexíveis
					</div>
					<h1 className="text-4xl md:text-5xl font-bold mb-6 tracking-tight">
						Escolha seu Plano
					</h1>
					<p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
						Selecione o plano ideal para suas necessidades. Faça upgrade ou
						downgrade a qualquer momento.
					</p>
				</div>

				{/* Mensagem de status da subscription */}
				{statusMessage && (
					<div className={getStatusMessageClassName(statusType)}>
						{isPending && !isCheckoutOverdue && (
							<div className="flex flex-col items-center text-center py-4">
								<div className="w-12 h-12 rounded-full border-4 border-emerald-200 border-t-emerald-500 animate-spin mb-3" />
								<h3 className="font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
									Assinatura sendo processada
								</h3>
								<p className="text-sm text-emerald-600 dark:text-emerald-400 max-w-xs">
									Aguarde a confirmação do pagamento. Você será notificado
									quando a ativação for concluída.
								</p>
							</div>
						)}
						{(!isPending || isCheckoutOverdue) && (
							<p className={getStatusTextClassName(statusType)}>
								{statusMessage}
							</p>
						)}
					</div>
				)}

				<div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
					{sortedPlans.map((plan) => {
						const blocked = isPlanBlocked(plan);
						return (
							<PlanCard
								key={plan.id}
								plan={plan}
								isCurrent={plan.id === currentPlan?.id}
								isPopular={plan.name === "Pro"}
								currentPlanMinutes={currentPlan?.monthlyMinutesLimit}
								onSelect={blocked ? undefined : () => handlePlanAction(plan.id)}
								isBlocked={blocked}
							/>
						);
					})}
				</div>

				{/* Alerta de suporte para checkout pendente há mais de 24h */}
				{isCheckoutOverdue && (
					<div className="mt-6 rounded-lg border border-destructive/50 bg-destructive/50 p-4">
						<div className="flex flex-col items-start gap-3">
							<AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
							<div>
								<p className="text-sm text-destructive font-medium">
									Pagamento pendente há mais de 24 horas
								</p>
								<p className="text-sm text-destructive/80 mt-1">
									Seu checkout está pendente há mais de 24 horas. Tente
									novamente ou entre em contato com o suporte.
								</p>
							</div>
							<div className="flex gap-2 w-full">
								<Button
									onClick={() => {
										setResolvePaymentOpen(true);
									}}
									className="w-full bg-destructive hover:bg-destructive/90 text-destructive-foreground"
								>
									Tentar pagamento novamente
								</Button>
								<Button
									variant="outline"
									onClick={() => setCheckoutResult(null)}
									className="w-full"
								>
									Fechar
								</Button>
							</div>
						</div>
					</div>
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

				{selectedPlan && currentPlan && (
					<PlanComparisonModal
						isOpen={isModalOpen}
						onClose={handleCloseModal}
						currentPlan={currentPlan as Plan}
						selectedPlan={selectedPlan as Plan}
						onConfirm={handleConfirmPlan}
						isPending={
							canCheckout ? createCheckout.isPending : changePlan.isPending
						}
					/>
				)}

				{/* Modal de resultado do checkout */}
				{checkoutResult === "success" && (
					<Dialog open onOpenChange={setCheckoutResult.bind(null, null)}>
						<DialogContent className="max-w-md text-center">
							<DialogHeader>
								<DialogTitle className="flex items-center justify-center gap-2">
									<CheckCircle2 className="w-8 h-8 text-emerald-600" />
									Pagamento confirmado
								</DialogTitle>
								<DialogDescription className="pt-2">
									Sua assinatura será ativada em breve. Enquanto isso, você pode
									continuar usando o plano atual.
								</DialogDescription>
							</DialogHeader>
							<div className="flex flex-col gap-3 pt-6">
								<Button
									onClick={handleGoToDashboard}
									className="w-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
								>
									Ir para o painel
								</Button>
								<Button
									variant="outline"
									onClick={() => setCheckoutResult(null)}
								>
									Voltar para planos
								</Button>
							</div>
						</DialogContent>
					</Dialog>
				)}

				{checkoutResult === "cancel" && (
					<Dialog open onOpenChange={setCheckoutResult.bind(null, null)}>
						<DialogContent className="max-w-md text-center">
							<DialogHeader>
								<DialogTitle className="flex items-center justify-center gap-2">
									<AlertCircle className="w-8 h-8 text-amber-600" />
									Checkout cancelado
								</DialogTitle>
								<DialogDescription className="pt-2">
									O checkout foi cancelado. Nenhuma cobrança foi realizada. Seu
									plano continua ativo.
								</DialogDescription>
							</DialogHeader>
							<div className="flex flex-col gap-3 pt-6">
								<Button
									onClick={handleGoToDashboard}
									className="w-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
								>
									Ir para o painel
								</Button>
								<Button
									variant="outline"
									onClick={() => setCheckoutResult(null)}
								>
									Voltar para planos
								</Button>
							</div>
						</DialogContent>
					</Dialog>
				)}
			</div>
		</div>
	);
}
