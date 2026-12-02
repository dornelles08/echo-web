import { ChevronLeft, ChevronRight, ExternalLink, Receipt } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useSubscriptionPayments } from "@/hooks/useSubscriptionPayments";
import { formatCurrencyBRL, formatDatePtBR } from "@/lib/format-br";

interface PaymentRow {
	id: string;
	number: string;
	amountDueCents: number;
	amountPaidCents: number;
	currency: string;
	status: string;
	periodStart: string;
	periodEnd: string;
	dueDate: string | null;
	paidAt: string | null;
	hostedInvoiceUrl: string | null;
	invoicePdfUrl: string | null;
	createdAt: string;
}

export function PaymentsHistory() {
	const [page, setPage] = useState(1);
	const perPage = 10;

	const { data, isLoading, isError } = useSubscriptionPayments(page, perPage);

	if (isLoading) {
		return (
			<section className="rounded-xl border border-border bg-card p-6 mt-6">
				<h2 className="text-lg font-semibold mb-4">Histórico de cobranças</h2>
				<div className="flex items-center gap-2">
					<div className="w-4 h-4 border-2 border-current rounded-full animate-spin" />
					<span className="text-sm text-muted-foreground">
						Carregando cobranças...
					</span>
				</div>
			</section>
		);
	}

	if (isError) {
		return (
			<section className="rounded-xl border border-border bg-card p-6 mt-6">
				<h2 className="text-lg font-semibold mb-4">Histórico de cobranças</h2>
				<p className="text-sm text-muted-foreground">
					Não foi possível carregar o histórico.
				</p>
			</section>
		);
	}

	if (!data || data.payments.length === 0) {
		return (
			<section className="rounded-xl border border-border bg-card p-6 mt-6">
				<div className="flex flex-col items-center justify-center py-8 text-center">
					<Receipt
						className="w-8 h-8 text-muted-foreground mb-3"
						aria-hidden="true"
					/>
					<h3 className="text-sm font-semibold text-foreground">
						Sem cobranças ainda
					</h3>
					<p className="text-sm text-muted-foreground mt-1">
						Suas faturas aparecerão aqui após a primeira cobrança.
					</p>
				</div>
			</section>
		);
	}

	const totalPages = Math.ceil(data.total / perPage);
	const payments: PaymentRow[] = data.payments;

	const statusLabel = (
		status: string,
	): { label: string; className: string } => {
		const labels: Record<string, { label: string; className: string }> = {
			draft: {
				label: "Rascunho",
				className:
					"bg-stone-50 text-stone-600 border-stone-100 dark:bg-stone-900 dark:text-stone-400 dark:border-stone-700",
			},
			open: {
				label: "Aberto",
				className:
					"bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/10 dark:text-amber-300 dark:border-amber-800",
			},
			paid: {
				label: "Pago",
				className:
					"bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/10 dark:text-emerald-300 dark:border-emerald-800",
			},
			uncollectible: {
				label: "Não cobrável",
				className:
					"bg-destructive/10 text-destructive border-destructive/20 dark:bg-destructive/5 dark:border-destructive",
			},
			void: {
				label: "Cancelado",
				className:
					"bg-stone-50 text-stone-600 border-stone-100 dark:bg-stone-900 dark:text-stone-400 dark:border-stone-700",
			},
		};
		return (
			labels[status] ?? {
				label: status,
				className: "bg-stone-50 text-stone-600 border-stone-100",
			}
		);
	};

	return (
		<section className="rounded-xl border border-border bg-card p-6 mt-6">
			<div className="flex items-center justify-between mb-4">
				<div>
					<h2 className="text-lg font-semibold">Histórico de cobranças</h2>
					<p className="text-sm text-muted-foreground">
						{data.total} cobrança{data.total !== 1 ? "s" : ""}
					</p>
				</div>
			</div>

			<div className="overflow-x-auto">
				<table className="w-full text-sm">
					<thead>
						<tr className="border-b border-border text-left text-xs text-muted-foreground">
							<th className="pb-3 font-medium">Data</th>
							<th className="pb-3 font-medium">Ciclo</th>
							<th className="pb-3 font-medium text-right">Valor</th>
							<th className="pb-3 font-medium">Status</th>
							<th className="pb-3 font-medium text-right">Ação</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-border">
						{payments.map((payment) => {
							const status = statusLabel(payment.status);
							const amount = formatCurrencyBRL(
								payment.amountDueCents,
								payment.currency,
							);
							const periodStart = formatDatePtBR(payment.periodStart);
							const periodEnd = formatDatePtBR(payment.periodEnd);
							const _dueDate = payment.dueDate
								? formatDatePtBR(payment.dueDate)
								: "—";

							return (
								<tr key={payment.id} className="group">
									<td className="pb-4 text-foreground">
										{new Date(payment.createdAt).toLocaleDateString("pt-BR")}
									</td>
									<td className="pb-4 text-muted-foreground">
										{periodStart} a {periodEnd}
									</td>
									<td className="pb-4 text-right text-foreground font-medium">
										{amount}
									</td>
									<td className="pb-4">
										<span
											className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium border ${status.className}`}
										>
											{status.label}
										</span>
									</td>
									<td className="pb-4 text-right">
										{payment.hostedInvoiceUrl || payment.invoicePdfUrl ? (
											<Button
												variant="ghost"
												size="icon-xs"
												asChild={false}
												onClick={() => {
													const url =
														payment.hostedInvoiceUrl ?? payment.invoicePdfUrl;
													if (url) {
														window.open(url, "_blank", "noopener,noreferrer");
													}
												}}
												className="text-muted-foreground hover:text-foreground hover:bg-accent"
												aria-label={`Abrir fatura ${payment.number}`}
											>
												<ExternalLink className="w-3 h-3" aria-hidden="true" />
												<span className="sr-only">
													Abrir fatura {payment.number}
												</span>
											</Button>
										) : (
											<span className="text-xs text-muted-foreground">
												Sem link
											</span>
										)}
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>

			<div className="mt-6 flex items-center justify-between">
				<p className="text-sm text-muted-foreground">
					Mostrando {data.payments.length} de {data.total} cobranças
				</p>
				<div className="flex items-center gap-2">
					<Button
						variant="outline"
						size="sm"
						onClick={() => setPage((p) => Math.max(1, p - 1))}
						disabled={page === 1}
						className="border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-400"
					>
						<ChevronLeft className="w-3 h-3 mr-1" />
						Anterior
					</Button>
					<Button
						variant="outline"
						size="sm"
						onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
						disabled={page === totalPages || totalPages === 0}
						className="border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-400"
					>
						Próximo
						<ChevronRight className="w-3 h-3 ml-1" />
					</Button>
				</div>
			</div>

			{dueDateNote(payments)}
		</section>
	);
}

function dueDateNote(payments: PaymentRow[]) {
	const upcoming = payments.find(
		(p) => p.status === "open" || p.status === "past_due",
	);
	if (!upcoming?.dueDate) return null;

	return (
		<div className="mt-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800">
			<p className="text-sm text-amber-700 dark:text-amber-300">
				Próximo vencimento:{" "}
				<time dateTime={upcoming.dueDate}>
					{formatDatePtBR(upcoming.dueDate)}
				</time>
				• {formatCurrencyBRL(upcoming.amountDueCents, upcoming.currency)}
			</p>
		</div>
	);
}
