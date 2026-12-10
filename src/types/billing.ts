export interface SubscriptionPlan {
	id: string;
	code: string;
	name: string;
	description: string | null;
	priceCents: number;
	currency: string;
	billingInterval: string;
	monthlyMinutesLimit: number;
	allowVideoUpload: boolean;
	audioRetentionDays: number;
	videoRetentionDays: number;
	maxSummaryAttemptsPerMedia: number;
	isActive: boolean;
}

export interface Subscription {
	id: string;
	plan: SubscriptionPlan | null;
	status: SubscriptionStatus;
	billingType: string;
	currentPeriodStart: string;
	currentPeriodEnd: string;
	cancelAtPeriodEnd: boolean;
	canceledAt: string | null;
	scheduledPlanId: string | null;
	scheduledChangeAt: string | null;
	hostedCheckoutUrl: string | null;
	checkoutExpiresAt: string | null;
	pastDueSince: string | null;
	createdAt: string;
	updatedAt: string;
	provider: string | null;
	providerCustomerId: string | null;
	providerSubscriptionId: string | null;
}

export interface Payment {
	id: string;
	number: string;
	amountDueCents: number;
	amountPaidCents: number;
	currency: string;
	status: SubscriptionStatus;
	periodStart: string;
	periodEnd: string;
	dueDate: string | null;
	paidAt: string | null;
	hostedInvoiceUrl: string | null;
	invoicePdfUrl: string | null;
	attemptCount: number;
	failureCode: string | null;
	failureMessage: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface CheckoutResponse {
	checkoutUrl: string;
	subscriptionId: string;
	status: SubscriptionStatus;
}

export interface PortalSessionResponse {
	portalUrl: string;
}

export type SubscriptionStatus =
	| "NONE"
	| "PENDING"
	| "INCOMPLETE"
	| "ACTIVE"
	| "PAST_DUE"
	| "SUSPENDED"
	| "CANCELED"
	| "CANCEL_AT_PERIOD_END";

export interface Plan {
	id: string;
	name: string;
	description: string | null;
	priceCents: number;
	monthlyMinutesLimit: number;
	allowVideoUpload: boolean;
	audioRetentionDays: number;
	videoRetentionDays: number;
	maxSummaryAttemptsPerMedia: number;
}
