import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

interface EmptyStateProps {
	title: string;
	description: string;
	actionLabel: string;
	onAction: () => void;
}

export function EmptyState({
	title,
	description,
	actionLabel,
	onAction,
}: EmptyStateProps) {
	return (
		<div className="flex flex-col items-center justify-center py-16 text-center">
			<div
				className="w-16 h-16 rounded-full bg-secondary/50 flex items-center justify-center text-muted-foreground mb-4"
				aria-hidden="true"
			>
				<ArrowRight className="w-8 h-8" />
			</div>
			<h3 className="text-lg font-semibold text-foreground">{title}</h3>
			<p className="text-sm text-muted-foreground mt-2 max-w-md">
				{description}
			</p>
			<Button
				onClick={onAction}
				className="mt-6 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-700"
			>
				{actionLabel}
			</Button>
		</div>
	);
}
