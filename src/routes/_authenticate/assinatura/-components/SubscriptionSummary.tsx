import { Calendar, Clock, RefreshCw } from "lucide-react";
import { formatCurrencyBRL, formatDatePtBR } from "@/lib/format-br";
import type { Subscription } from "@/types/billing";

interface SubscriptionSummaryProps {
	subscription: Subscription;
}

export function SubscriptionSummary({
	subscription,
}: SubscriptionSummaryProps) {
	const statusLabel = getStatusLabel(subscription.status);
	const statusVariant = getStatusVariant(subscription.status);

	const periodStart = formatDatePtBR(subscription.currentPeriodStart);
	const periodEnd = formatDatePtBR(subscription.currentPeriodEnd);

	const hasScheduledChange =
		!!subscription.scheduledPlanId && !!subscription.scheduledChangeAt;
	const hasScheduledCancel =
		subscription.cancelAtPeriodEnd && !!subscription.canceledAt;

	return (
		<section className="rounded-xl border border-border bg-card p-6">
			<div className="flex items-center justify-between mb-4">
				<div>
					<h2 className="text-lg font-semibold">Plano atual</h2>
					<p className="text-sm text-muted-foreground">
						{subscription.plan?.name ?? "—"}
					</p>
				</div>
				<span
					className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
						statusVariant.className
					}`}
				>
					<span
						className="w-1.5 h-1.5 rounded-full"
						aria-hidden="true"
						style={{ backgroundColor: statusVariant.dot }}
					/>
					{statusLabel.label}
				</span>
			</div>

			{subscription.plan && (
				<div className="grid gap-4 sm:grid-cols-2 mb-6">
					<div className="rounded-lg border border-border p-4">
						<p className="text-xs text-muted-foreground uppercase tracking-wider">
							Preço
						</p>
						<p className="text-2xl font-bold">
							{formatCurrencyBRL(subscription.plan.priceCents)}
						</p>
					</div>
					<div className="rounded-lg border border-border p-4">
						<p className="text-xs text-muted-foreground uppercase tracking-wider">
							Moeda
						</p>
						<p className="text-sm font-medium text-foreground">
							{subscription.plan.currency.toUpperCase()}
						</p>
					</div>
					<div className="rounded-lg border border-border p-4">
						<p className="text-xs text-muted-foreground uppercase tracking-wider">
							Minutos / ciclo
						</p>
						<p className="text-2xl font-bold">
							{subscription.plan.monthlyMinutesLimit} min
						</p>
					</div>
					<div className="rounded-lg border border-border p-4">
						<p className="text-xs text-muted-foreground uppercase tracking-wider">
							Ciclo de cobrança
						</p>
						<p className="text-sm font-medium text-foreground">
							{subscription.plan.billingInterval.charAt(0).toUpperCase() +
								subscription.plan.billingInterval.slice(1)}
						</p>
					</div>
				</div>
			)}

			<div className="rounded-lg border border-border p-4">
				<div className="flex items-center justify-between mb-3">
					<span className="text-sm text-muted-foreground">Período atual</span>
					<RefreshCw className="w-4 h-4 text-muted-foreground" />
				</div>
				<p className="text-sm text-foreground mb-2">
					{periodStart} a {periodEnd}
				</p>

				{subscription.currentPeriodEnd && (
					<div className="flex items-center gap-2 mb-3">
						<Clock className="w-4 h-4 text-muted-foreground" />
						<span className="text-sm text-foreground">
							Próxima cobrança:{" "}
							<time dateTime={subscription.currentPeriodEnd}>
								{formatDatePtBR(subscription.currentPeriodEnd)}
							</time>
						</span>
					</div>
				)}

				<div className="flex items-center gap-2">
					<Calendar className="w-4 h-4 text-muted-foreground" />
					<span className="text-sm text-foreground">
						Início do período:{" "}
						<time dateTime={subscription.currentPeriodStart}>
							{periodStart}
						</time>
					</span>
				</div>
			</div>

			{hasScheduledChange && (
				<div className="mt-4 rounded-lg border border-border p-4 bg-amber-50 dark:bg-amber-950/10 border-amber-100 dark:border-amber-800">
					<p className="text-xs text-amber-700 dark:text-amber-300 mb-1">
						Mudança de plano agendada
					</p>
					<p className="text-sm text-foreground">
						Alteração efetiva em{" "}
						<time dateTime={subscription.scheduledChangeAt ?? ""}>
							{formatDatePtBR(subscription.scheduledChangeAt ?? "")}
						</time>
						.
					</p>
				</div>
			)}

			{hasScheduledCancel && (
				<div className="mt-4 rounded-lg border border-destructive/50 bg-destructive/50 p-4 border-destructive/100 dark:border-destructive/30">
					<p className="text-xs text-destructive mb-1">Cancelamento agendado</p>
					<p className="text-sm text-foreground">
						O acesso será mantido até o fim do período atual.
					</p>
				</div>
			)}

			{subscription.pastDueSince && (
				<div className="mt-4 rounded-lg border border-amber-500/50 bg-amber-50/50 dark:bg-amber-950/10 p-4 border-amber-200 dark:border-amber-800">
					<p className="text-xs text-amber-700 dark:text-amber-300 mb-1">
						Pagamento vencido
					</p>
					<p className="text-sm text-foreground">
						Regularize sua assinatura para evitar suspensão.
					</p>
				</div>
			)}
		</section>
	);
}

function getStatusLabel(status: string): { label: string } {
	const labels: Record<string, { label: string }> = {
		NONE: { label: "Sem assinatura" },
		PENDING: { label: "Pendente" },
		INCOMPLETE: { label: "Incompleto" },
		ACTIVE: { label: "Ativo" },
		PAST_DUE: { label: "Vencido" },
		SUSPENDED: { label: "Suspenso" },
		CANCELED: { label: "Cancelado" },
		CANCEL_AT_PERIOD_END: { label: "Cancelar ao fim do período" },
	};
	return labels[status] ?? { label: status };
}

function getStatusVariant(status: string): { className: string; dot: string } {
	const variants: Record<string, { className: string; dot: string }> = {
		ACTIVE: {
			className:
				"border-emerald-100 text-emerald-700 bg-emerald-50 dark:bg-emerald-950/10 dark:border-emerald-800 dark:text-emerald-300",
			dot: "#10b981",
		},
		PENDING: {
			className:
				"border-amber-100 text-amber-700 bg-amber-50 dark:bg-amber-950/10 dark:border-amber-800 dark:text-amber-300",
			dot: "#f59e0b",
		},
		INCOMPLETE: {
			className:
				"border-amber-100 text-amber-700 bg-amber-50 dark:bg-amber-950/10 dark:border-amber-800 dark:text-amber-300",
			dot: "#f59e0b",
		},
		PAST_DUE: {
			className:
				"border-amber-100 text-amber-700 bg-amber-50 dark:bg-amber-950/10 dark:border-amber-800 dark:text-amber-300",
			dot: "#f59e0b",
		},
		SUSPENDED: {
			className:
				"border-destructive/20 text-destructive bg-destructive/5 dark:border-destructive",
			dot: "#ef4444",
		},
		CANCELED: {
			className:
				"border-stone-200 text-stone-600 bg-stone-50 dark:bg-stone-900 dark:border-stone-700 dark:text-stone-400",
			dot: "#9ca3af",
		},
		CANCEL_AT_PERIOD_END: {
			className:
				"border-destructive/20 text-destructive bg-destructive/5 dark:border-destructive",
			dot: "#ef4444",
		},
		NONE: {
			className:
				"border-stone-200 text-stone-600 bg-stone-50 dark:bg-stone-900 dark:border-stone-700 dark:text-stone-400",
			dot: "#9ca3af",
		},
	};
	return (
		variants[status] ?? {
			className:
				"border-stone-200 text-stone-600 bg-stone-50 dark:bg-stone-900 dark:border-stone-700 dark:text-stone-400",
			dot: "#9ca3af",
		}
	);
}
