import { createRouter, RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import ReactDOM from "react-dom/client";

import { ThemeProvider } from "./context/ThemeContext.tsx";
import { Toaster, ToastProvider } from "./context/ToastContext.tsx";
import * as TanStackQueryProvider from "./integrations/tanstack-query/root-provider.tsx";
import { BASE_PATH } from "./lib/base";
import { initSentry } from "./lib/sentry";
import reportWebVitals from "./reportWebVitals.ts";
// Import the generated route tree
import { routeTree } from "./routeTree.gen";
import "./styles.css";

// Inicializa o Sentry para capturar erros do front-end
initSentry();

// Create a new router instance

const TanStackQueryProviderContext = TanStackQueryProvider.getContext();
const router = createRouter({
	routeTree,
	// Sob subpath (homelab: /echo) o router precisa conhecer o prefixo p/ casar
	// as rotas; na raiz local BASE_PATH é "" e o basepath é "/".
	basepath: BASE_PATH === "" ? "/" : BASE_PATH,
	context: {
		...TanStackQueryProviderContext,
	},
	defaultPreload: "intent",
	scrollRestoration: true,
	defaultStructuralSharing: true,
	defaultPreloadStaleTime: 0,
});

// Register the router instance for type safety
declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}

// Render the app
const rootElement = document.getElementById("app");
if (rootElement && !rootElement.innerHTML) {
	const root = ReactDOM.createRoot(rootElement);
	root.render(
		<StrictMode>
			<TanStackQueryProvider.Provider {...TanStackQueryProviderContext}>
				<ThemeProvider>
					<ToastProvider>
						<RouterProvider router={router} />
						<Toaster />
					</ToastProvider>
				</ThemeProvider>
			</TanStackQueryProvider.Provider>
		</StrictMode>,
	);
}

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
