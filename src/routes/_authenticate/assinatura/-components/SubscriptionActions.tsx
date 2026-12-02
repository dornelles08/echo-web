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
	const [confirmDialog, setConfirmDialog] = useState<{
		type: "cancel" | "reactivate" | "downgrade";
		plan?: Plan;
	} | null>(null);

	if (!currentPlan) return null;

	const status = subscription.status;
	const isActive = status === "ACTIVE";
	const isPending = status === "PENDING" || status === "INCOMPLETE";
	const isCanceled = status === "CANCELED";
	const isPastDue = status === "PAST_DUE";
	const isCancelAtPeriodEnd = status === "CANCEL_AT_PERIOD_END";
	const hasScheduledChange = !!subscription.scheduledPlanId;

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

	return (
		<section className="rounded-xl border border-border bg-card p-6">
			<h2 className="text-lg font-semibold mb-4">Ações da assinatura</h2>

			{/* Estado pendente / incompleto */}
			{isPending && (
				<div className="mb-6 rounded-lg border border-border p-4">
					<p className="text-sm text-muted-foreground mb-3">
						Sua assinatura está sendo processada. Aguarde a confirmação do
						pagamento para continuar.
					</p>
					<Button variant="outline" onClick={() => window.location.reload()}>
						<RefreshCw className="w-4 h-4 mr-2" /> Atualizar status
					</Button>
				</div>
			)}

			{/* Contratar (sem plano ativo ou free) */}
			{!isActive && !isPending && !isCanceled && !isCancelAtPeriodEnd && (
				<div className="space-y-3">
					<h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Contratar plano
					</h3>
					{higherPlans.map((plan) => (
						<Button
							key={plan.id}
							onClick={() => onCheckout(plan.id)}
							className="w-full justify-between"
						>
							<span>
								{plan.name} • {formatCurrencyBRL(plan.priceCents)}
							</span>
							<ArrowRight className="w-4 h-4" />
						</Button>
					))}
				</div>
			)}

			{/* Upgrade (plano ativo) */}
			{isActive && higherPlans.length > 0 && (
				<div className="mt-6 space-y-3">
					<h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Upgrade
					</h3>
					<p className="text-xs text-muted-foreground mb-3">
						Imediato. O novo preço vale a partir do próximo ciclo.
					</p>
					{higherPlans.map((plan) => (
						<Button
							key={plan.id}
							onClick={() => onChangePlan(plan.id)}
							className="w-full justify-between"
						>
							<span>
								{plan.name} • {formatCurrencyBRL(plan.priceCents)}
							</span>
							<ArrowRight className="w-4 h-4" />
						</Button>
					))}
				</div>
			)}

			{/* Downgrade agendado */}
			{isActive && lowerPlans.length > 0 && !hasScheduledChange && (
				<div className="mt-6 space-y-3">
					<h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Downgrade (agendado)
					</h3>
					<p className="text-xs text-muted-foreground mb-3">
						O novo plano vale a partir do fim do período atual.
					</p>
					{lowerPlans.map((plan) => (
						<Button
							key={plan.id}
							variant="outline"
							onClick={() => setConfirmDialog({ type: "downgrade", plan })}
							className="w-full justify-between border-stone-300 dark:border-stone-700 hover:border-stone-400 dark:hover:border-stone-500"
						>
							<span>
								{plan.name} • {formatCurrencyBRL(plan.priceCents)}
							</span>
							<ArrowRight className="w-4 h-4" />
						</Button>
					))}
				</div>
			)}

			{/* Mudança já agendada */}
			{hasScheduledChange && subscription.scheduledPlanId && (
				<div className="mt-6 rounded-lg border border-emerald-100 bg-emerald-50 dark:bg-emerald-950/10 p-4 border-emerald-200 dark:border-emerald-800">
					<p className="text-xs text-emerald-700 dark:text-emerald-300 mb-1">
						Mudança agendada
					</p>
					<p className="text-sm text-foreground">
						Seu plano será alterado no fim do período atual. Sem custos
						adicionais neste ciclo.
					</p>
				</div>
			)}

			{/* Cancelar */}
			{(isActive || isCancelAtPeriodEnd || isPastDue) && !isCanceled && (
				<div className="mt-6 space-y-3">
					<h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Cancelar assinatura
					</h3>
					<p className="text-xs text-muted-foreground mb-3">
						O acesso é mantido até o fim do período atual.
					</p>
					<Button
						variant="destructive"
						onClick={() => setConfirmDialog({ type: "cancel" })}
						className="w-full"
					>
						<Trash2 className="w-4 h-4 mr-2" /> Cancelar plano
					</Button>
				</div>
			)}

			{/* Reativar */}
			{isCanceled && (
				<div className="mt-6 space-y-3">
					<h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
						Reativar assinatura
					</h3>
					<p className="text-xs text-muted-foreground mb-3">
						Desfaz o cancelamento antes do fim do período.
					</p>
					<Button
						onClick={() => setConfirmDialog({ type: "reactivate" })}
						className="w-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
					>
						<CheckCircle2 className="w-4 h-4 mr-2" /> Reativar plano
					</Button>
				</div>
			)}

			{/* Alterar cartão / Portal */}
			<div className="mt-6 space-y-3">
				<h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
					Meio de pagamento
				</h3>
				<p className="text-xs text-muted-foreground mb-3">
					Atualize cartão, veja faturas e gerencie sua assinatura no portal do
					cliente.
				</p>
				<Button
					variant="outline"
					onClick={onOpenPortal}
					className="w-full justify-between border-stone-300 dark:border-stone-700 hover:border-stone-400 dark:hover:border-stone-500"
				>
					<span>
						<CreditCard className="w-4 h-4 mr-2" /> Alterar cartão
					</span>
					<ArrowRight className="w-4 h-4" />
				</Button>
			</div>

			{/* Dialogs de confirmação */}
			{confirmDialog && (
				<Dialog
					open={!!confirmDialog}
					onOpenChange={() => setConfirmDialog(null)}
				>
					<DialogContent>
						<DialogHeader>
							<DialogTitle>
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
							<Button variant="outline" onClick={() => setConfirmDialog(null)}>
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
										? "bg-destructive text-white hover:bg-destructive/90"
										: confirmDialog.type === "reactivate"
											? "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
											: "bg-primary text-primary-foreground hover:bg-primary/90"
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
