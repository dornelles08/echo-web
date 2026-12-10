import { useNavigate } from "@tanstack/react-router";
import {
	ArrowRight,
	CheckCircle2,
	CreditCard,
	RefreshCw,
	Trash2,
} from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrencyBRL } from "@/lib/format-br";
import type { Plan, Subscription } from "@/types/billing";

interface SubscriptionActionsProps {
	subscription: Subscription;
	currentPlan: Plan | null;
	plans: Plan[];
	onCheckout: (planId: string) => void;
	onChangePlan: (planId: string) => void;
	onCancel: () => void;
	onReactivate: () => void;
	onOpenPortal: () => void;
}

export function SubscriptionActions({
	subscription,
	currentPlan,
	plans,
	onCheckout,
	onChangePlan,
	onCancel,
	onReactivate,
	onOpenPortal,
}: SubscriptionActionsProps) {
	const navigate = useNavigate();
	const [confirmDialog, setConfirmDialog] = useState<{
		type: "cancel" | "reactivate" | "downgrade";
		plan?: Plan;
	} | null>(null);

	if (!currentPlan) return null;

	const status = subscription.status;

	// Plano Free: não há assinatura real no Stripe, então não há o que
	// cancelar/reativar/alterar. Mostra apenas um botão para ver os planos.
	const isFreePlan =
		subscription.provider === "free" ||
		subscription.providerSubscriptionId?.startsWith("free-") ||
		subscription.providerCustomerId === "free" ||
		currentPlan?.id.toLowerCase().includes("free") ||
		currentPlan?.name.toLowerCase().includes("free");
	if (isFreePlan) {
		return (
			<section className="rounded-xl border border-border bg-card p-6">
				<h2 className="text-lg font-semibold text-foreground mb-4">
					Ações da assinatura
				</h2>
				<div className="flex flex-col items-center justify-center py-16 text-center">
					<h3 className="text-lg font-semibold text-foreground">
						Você ainda não tem uma assinatura ativa
					</h3>
					<p className="text-sm text-muted-foreground mt-2 max-w-md">
						Escolha um plano para começar a usar todos os recursos do Echo.
					</p>
					<Button
						onClick={() =>
							navigate({
								to: "/plans",
								search: { plan: undefined, checkout: undefined },
							})
						}
						className="mt-6 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
					>
						Ver planos
					</Button>
				</div>
			</section>
		);
	}
	const isActive = status === "ACTIVE";
	const isPending = status === "PENDING" || status === "INCOMPLETE";
	const isCanceled = status === "CANCELED";
	const isPastDue = status === "PAST_DUE";
	const isCancelAtPeriodEnd = status === "CANCEL_AT_PERIOD_END";
	const hasScheduledChange = !!subscription.scheduledPlanId;

	// Detecção de customer real do Stripe (para portal de pagamento)
	const hasStripeCustomer =
		!!subscription.providerCustomerId &&
		subscription.providerCustomerId.startsWith("cus_");

	const higherPlans = plans.filter(
		(p) =>
			p.monthlyMinutesLimit > currentPlan.monthlyMinutesLimit &&
			p.id !== currentPlan.id,
	);
	const lowerPlans = plans.filter(
		(p) =>
			p.monthlyMinutesLimit < currentPlan.monthlyMinutesLimit &&
			p.id !== currentPlan.id,
	);

	// Downgrade para Free encerra a assinatura paga (mesmo efeito de cancelar),
	// então não faz sentido mostrar as duas ações ao mesmo tempo.
	const hasFreeDowngrade = lowerPlans.some(
		(plan) => plan.name.toLowerCase() === "free",
	);

	const ActionButton = ({
		children,
		onClick,
		variant = "default",
		className,
	}: {
		children: React.ReactNode;
		onClick: () => void;
		variant?: "default" | "outline" | "destructive";
		className?: string;
	}) => (
		<Button
			onClick={onClick}
			variant={variant}
			className={`w-full justify-between ${className ?? ""}`}
		>
			{children}
		</Button>
	);

	return (
		<section className="rounded-xl border border-border bg-card p-6">
			<h2 className="text-lg font-semibold text-foreground mb-4">
				Ações da assinatura
			</h2>

			{/* Estado pendente / incompleto */}
			{isPending && (
				<div className="mb-6 rounded-lg border border-emerald-100 bg-emerald-50/50 p-4 dark:border-emerald-900/30 dark:bg-emerald-950/10">
					<div className="flex items-start gap-3">
						<RefreshCw className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
						<div>
							<p className="text-sm text-emerald-700 dark:text-emerald-400 mb-1">
								Sua assinatura está sendo processada.
							</p>
							<p className="text-xs text-emerald-600 dark:text-emerald-400">
								Aguarde a confirmação do pagamento para continuar.
							</p>
						</div>
					</div>
					<div className="mt-4">
						<ActionButton
							onClick={() => window.location.reload()}
							variant="outline"
							className="border-emerald-600 text-emerald-700 dark:border-emerald-400 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/20"
						>
							<RefreshCw className="w-4 h-4 mr-2" />
							Atualizar status
						</ActionButton>
					</div>
				</div>
			)}

			{/* Contratar (sem plano ativo ou free) */}
			{!isActive && !isPending && !isCanceled && !isCancelAtPeriodEnd && (
				<div className="space-y-3">
					<h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Contratar plano
					</h3>
					{higherPlans.map((plan) => (
						<ActionButton
							key={plan.id}
							onClick={() => onCheckout(plan.id)}
							variant="default"
							className="bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
						>
							<span className="text-sm text-white">
								{plan.name} • {formatCurrencyBRL(plan.priceCents)}
							</span>
							<ArrowRight className="w-3.5 h-3.5 text-white" />
						</ActionButton>
					))}
				</div>
			)}

			{/* Upgrade (plano ativo) */}
			{isActive && higherPlans.length > 0 && (
				<div className="mt-6 space-y-3">
					<h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Upgrade
					</h3>
					<p className="text-xs text-muted-foreground mb-3">
						Imediato. O novo preço vale a partir do próximo ciclo.
					</p>
					{higherPlans.map((plan) => (
						<ActionButton
							key={plan.id}
							onClick={() => onChangePlan(plan.id)}
							variant="default"
							className="bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
						>
							<span className="text-sm text-white">
								{plan.name} • {formatCurrencyBRL(plan.priceCents)}
							</span>
							<ArrowRight className="w-3.5 h-3.5 text-white" />
						</ActionButton>
					))}
				</div>
			)}

			{/* Downgrade agendado */}
			{isActive && lowerPlans.length > 0 && !hasScheduledChange && (
				<div className="mt-6 space-y-3">
					<h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Downgrade (agendado)
					</h3>
					<p className="text-xs text-muted-foreground mb-3">
						O novo plano vale a partir do fim do período atual.
					</p>
					{lowerPlans.map((plan) => (
						<ActionButton
							key={plan.id}
							onClick={() => setConfirmDialog({ type: "downgrade", plan })}
							variant="outline"
							className="border-stone-200 text-stone-700 hover:border-stone-400 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:border-stone-500 dark:hover:bg-stone-800/50"
						>
							<span className="text-sm">
								{plan.name} • {formatCurrencyBRL(plan.priceCents)}
							</span>
							<ArrowRight className="w-3.5 h-3.5" />
						</ActionButton>
					))}
				</div>
			)}

			{/* Mudança já agendada */}
			{hasScheduledChange && subscription.scheduledPlanId && (
				<div className="mt-6 rounded-lg border border-emerald-100 bg-emerald-50/50 p-4 dark:border-emerald-900/30 dark:bg-emerald-950/10">
					<p className="text-xs text-emerald-700 dark:text-emerald-300 mb-1">
						Mudança agendada
					</p>
					<p className="text-xs text-foreground">
						Seu plano será alterado no fim do período atual. Sem custos
						adicionais neste ciclo.
					</p>
				</div>
			)}

			{/* Cancelar */}
			{(isActive || isCancelAtPeriodEnd || isPastDue) &&
				!isCanceled &&
				!hasFreeDowngrade && (
				<div className="mt-6 space-y-3">
					<h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Cancelar assinatura
					</h3>
					<p className="text-xs text-muted-foreground mb-3">
						O acesso é mantido até o fim do período atual.
					</p>
					<ActionButton
						onClick={() => setConfirmDialog({ type: "cancel" })}
						variant="destructive"
						className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
					>
						<Trash2 className="w-4 h-4 mr-2" /> Cancelar plano
					</ActionButton>
				</div>
			)}

			{/* Reativar */}
			{isCanceled && (
				<div className="mt-6 space-y-3">
					<h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Reativar assinatura
					</h3>
					<p className="text-xs text-muted-foreground mb-3">
						Desfaz o cancelamento antes do fim do período.
					</p>
					<ActionButton
						onClick={() => setConfirmDialog({ type: "reactivate" })}
						variant="default"
						className="bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
					>
						<CheckCircle2 className="w-4 h-4 mr-2" /> Reativar plano
					</ActionButton>
				</div>
			)}

			{/* Alterar cartão / Portal */}
			{hasStripeCustomer && (
				<div className="mt-6 space-y-3">
					<h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Meio de pagamento
					</h3>
					<p className="text-xs text-muted-foreground mb-3">
						Atualize cartão, veja faturas e gerencie sua assinatura no portal do
						cliente.
					</p>
					<ActionButton
						onClick={onOpenPortal}
						variant="outline"
						className="border-stone-200 text-stone-700 hover:border-stone-400 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:border-stone-500 dark:hover:bg-stone-800/50"
					>
						<CreditCard className="w-4 h-4 mr-2" /> Alterar cartão
						<ArrowRight className="w-3.5 h-3.5" />
					</ActionButton>
				</div>
			)}

			{/* Dialogs de confirmação */}
			{confirmDialog && (
				<Dialog
					open={!!confirmDialog}
					onOpenChange={() => setConfirmDialog(null)}
				>
					<DialogContent>
						<DialogHeader>
							<DialogTitle className="text-foreground">
								{confirmDialog.type === "cancel"
									? "Cancelar assinatura?"
									: confirmDialog.type === "reactivate"
										? "Reativar assinatura?"
										: `Agendar downgrade para ${confirmDialog.plan?.name}?`}
							</DialogTitle>
							<DialogDescription className="pt-2">
								{confirmDialog.type === "cancel"
									? "O acesso será mantido até o fim do período atual. Você não será cobrado novamente."
									: confirmDialog.type === "reactivate"
										? "O cancelamento será desfeito e o plano continua ativo até o fim do período."
										: `O downgrade será aplicado no fim do ciclo atual. O novo preço de ${formatCurrencyBRL(confirmDialog.plan?.priceCents ?? 0)} vale a partir do próximo ciclo.`}
							</DialogDescription>
						</DialogHeader>
						<div className="flex gap-3 pt-6">
							<Button
								variant="outline"
								onClick={() => setConfirmDialog(null)}
								className="flex-1 border-stone-200 text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800/50"
							>
								Não
							</Button>
							<Button
								onClick={() => {
									if (confirmDialog.type === "cancel") {
										onCancel();
									} else if (confirmDialog.type === "reactivate") {
										onReactivate();
									} else if (
										confirmDialog.type === "downgrade" &&
										confirmDialog.plan
									) {
										onChangePlan(confirmDialog.plan.id);
									}
									setConfirmDialog(null);
								}}
								className={
									confirmDialog.type === "cancel"
										? "bg-destructive hover:bg-destructive/90 text-destructive-foreground"
										: confirmDialog.type === "reactivate"
											? "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
											: "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
								}
							>
								{confirmDialog.type === "cancel"
									? "Sim, cancelar"
									: confirmDialog.type === "reactivate"
										? "Sim, reativar"
										: "Sim, agendar downgrade"}
							</Button>
						</div>
					</DialogContent>
				</Dialog>
			)}
		</section>
	);
}
