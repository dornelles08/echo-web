import { Clock, Timer } from "lucide-react";

interface UsageSummaryProps {
	user: NonNullable<
		ReturnType<typeof import("@/hooks/useUserLimits")["useUserLimits"]>
	>["user"];
}

export function UsageSummary({ user }: UsageSummaryProps) {
	if (!user) return null;

	const percentage = Math.min(
		(user.minutesUsed / user.plan.monthlyMinutesLimit) * 100,
		100,
	);
	const minutesRemaining = user.plan.monthlyMinutesLimit - user.minutesUsed;
	const cycleEnd = new Date(user.cycleEnd);
	const resetDay = cycleEnd.getDate().toString().padStart(2, "0");
	const resetMonth = (cycleEnd.getMonth() + 1).toString().padStart(2, "0");

	return (
		<section className="rounded-xl border border-border bg-card p-6 mt-6">
			<div className="flex items-center justify-between mb-4">
				<h2 className="text-lg font-semibold">Consumo do ciclo</h2>
				<Clock className="w-4 h-4 text-muted-foreground" />
			</div>

			<div className="flex justify-between items-center mb-2">
				<span className="text-sm text-muted-foreground">
					Minutos utilizados
				</span>
				<span className="text-sm font-semibold text-foreground">
					{user.minutesUsed} min
				</span>
			</div>
			<div className="h-1.5 bg-secondary rounded-full overflow-hidden mb-4">
				<div
					className="h-full bg-emerald-500 rounded-full transition-all duration-300"
					style={{ width: `${percentage}%` }}
					aria-valuenow={percentage}
					aria-valuemin={0}
					aria-valuemax={100}
					role="progressbar"
				/>
			</div>
			<div className="flex justify-between items-center mb-6">
				<span className="text-sm text-muted-foreground">Saldo restante</span>
				<span
					className={`text-sm font-medium ${
						minutesRemaining <= 0 ? "text-destructive" : "text-foreground"
					}`}
				>
					{minutesRemaining} min
				</span>
			</div>

			<div className="grid gap-4 sm:grid-cols-2 text-xs">
				<div className="flex items-center gap-2">
					<Timer className="w-4 h-4 text-muted-foreground" />
					<span className="text-muted-foreground">Data de renovação: </span>
					<span className="text-foreground">
						{resetDay}/{resetMonth}
					</span>
				</div>
				<div className="flex items-center gap-2 justify-end">
					<span className="text-muted-foreground">
						Ciclo: {user.minutesUsed} / {user.plan.monthlyMinutesLimit} min
					</span>
				</div>
			</div>

			{percentage >= 80 && (
				<div className="mt-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800">
					<p className="text-sm text-amber-700 dark:text-amber-300">
						Você já utilizou <strong>{percentage.toFixed(0)}%</strong>
						da franquia deste ciclo. Considere fazer upgrade para evitar
						interrupções.
					</p>
				</div>
			)}
		</section>
	);
}
