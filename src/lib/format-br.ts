/**
 * Utilitários de formatação em português do Brasil (pt-BR) e real (BRL).
 * Centraliza a formatação de moeda e datas para consistência em toda a UI.
 */

export function formatCurrencyBRL(cents: number, currency = "BRL"): string {
	return new Intl.NumberFormat("pt-BR", {
		style: "currency",
		currency,
		minimumFractionDigits: 2,
		maximumFractionDigits: 2,
	}).format(cents / 100);
}

export function formatDatePtBR(isoString: string): string {
	return new Date(isoString).toLocaleDateString("pt-BR", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
	});
}

export function formatDateTimePtBR(isoString: string): string {
	return new Date(isoString).toLocaleString("pt-BR", {
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}
