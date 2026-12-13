const express = require("express");
const { describeAtlassianSiteHostsProblem } = require("./lib/jira-query-inputs");
const { createLocalFolderRouter } = require("./routes/local-folder");
const {
	registerApiCompressionMiddleware,
} = require("./middleware/api-compression");
const {
	registerBodyLimitMiddleware,
} = require("./middleware/body-limits");
const {
	registerAiCostRateLimitMiddleware,
} = require("./middleware/rate-limit");
const {
	createCallerIdentityMiddleware,
} = require("./middleware/caller-identity");
const {
	registerChatThreadOwnershipGuards,
} = require("./lib/rovo-app-thread-ownership");
const {
	createRuntimeAdminControls,
} = require("./middleware/runtime-admin");
const {
	registerSecurityMiddleware,
} = require("./middleware/security");
const {
	registerPersonalGraphRoutes,
} = require("./routes/personal-graph");
const {
	registerStatusRoutes,
} = require("./routes/status");
const {
	registerVpkHtmlRoutes,
} = require("./routes/vpk-html");
const {
	registerMediaRoutes,
} = require("./routes/media");
const {
	registerOrchestratorRoutes,
} = require("./routes/orchestrator");
const {
	registerDemosRoutes,
} = require("./routes/demos");
const {
	registerBrowserWorkspacesRoutes,
} = require("./routes/browser-workspaces");
const {
	registerChromiumPreviewRoutes,
} = require("./routes/chromium-preview");
const {
	registerRovoAppRoutes,
} = require("./routes/rovo-app");
const {
	registerRovoChatProxyRoutes,
} = require("./routes/rovo-chat-proxy");
const {
	registerRealtimeRoutes,
} = require("./routes/realtime");
const {
	registerAiUtilitiesRoutes,
} = require("./routes/ai-utilities");
const {
	registerChatControlRoutes,
} = require("./routes/chat-control");
const {
	registerChatSdkRoutes,
} = require("./routes/chat-sdk");
const {
	registerChatSkipQuestionRoutes,
} = require("./routes/chat-skip-question");
const {
	registerAgentModeRoutes,
} = require("./routes/agent-mode");
const {
	registerGenuiRoutes,
} = require("./routes/genui");

function createBackendApp(dependencies = {}, options = {}) {
	const {
		expressImpl = express,
		logger = console,
	} = dependencies;
	const {
		createCallerIdentity = createCallerIdentityMiddleware,
		createRuntimeAdmin = createRuntimeAdminControls,
		registerAiCostRateLimit = registerAiCostRateLimitMiddleware,
		registerApiCompression = registerApiCompressionMiddleware,
		registerBodyLimit = registerBodyLimitMiddleware,
		registerRoutes = registerBackendAppRoutes,
		registerSecurity = registerSecurityMiddleware,
	} = options;

	const app = expressImpl();
	// First on the stack: in production every request but /healthcheck needs the caller
	// the SLAuth sidecar names (X-Slauth-Subject), including static pages and WebSocket
	// token requests.
	app.use(createCallerIdentity({ logger }));
	app.use("/api/local-folder", createLocalFolderRouter());
	const { allowedOrigins } = registerSecurity(app);
	const runtimeAdminControls = createRuntimeAdmin({ allowedOrigins });

	registerAiCostRateLimit(app);
	registerBodyLimit(app, { expressImpl });
	registerApiCompression(app);

	logger.log("[STARTUP] Middleware configured");
	const atlassianSiteHostsProblem = describeAtlassianSiteHostsProblem();
	if (atlassianSiteHostsProblem) {
		logger.warn?.(`[STARTUP] ${atlassianSiteHostsProblem}`);
	}

	registerRoutes(app, {
		...dependencies,
		...runtimeAdminControls,
	});

	return {
		app,
		allowedOrigins,
		...runtimeAdminControls,
	};
}

function registerBackendAppRoutes(app, dependencies = {}) {
	const {
		abortControllerFromRequest,
		activeRequests,
		advanceAgentsRfpDemoProcessing,
		agentsRfpDemoStateManager,
		appendRuntimeSocketToken,
		browserWorkspaceManager,
		buildLlmRoutingStatus,
		buildQuestionCardSkipNotification,
		buildRuntimeStatusSnapshot,
		buildUserMessage,
		cancelActiveDeferredToolCallRecord,
		cancelChat,
		cancelPausedDeferredToolCallRecord,
		checkpointManager,
		chromiumPreviewManager,
		clearActiveDeferredToolCall,
		clearPausedRovoToolCallsForThread,
		clearPlanSession,
		collectUploadIdsFromMessages,
		createRovoUnavailableError,
		createRuntimeSocketToken,
		debugLog,
		debugMode,
		deleteAgentsRfpDemoThread,
		deleteThreadBrowserWorkspace,
		destroyMirrorBrowser,
		detachPausedRovoToolCall,
		ensureThreadBrowserWorkspace,
		generateAgentDataFlowText,
		generatedFilesManager,
		generatedMediaOwnerStore,
		generateSuggestedQuestions,
		generateTextViaGateway,
		getAiGatewayConfigReport,
		getAgentMode,
		getEnvVars,
		getMirrorBrowser,
		getRovoAvailability,
		getThreadBrowserWorkspace,
		handleChatSdkRequest,
		hasGatewayUrlConfigured,
		isBrowserWorkspaceNotFoundError,
		isRovoAvailable,
		logger = console,
		maybeMigratePersistedThreadBrowserScreenshots,
		orchestratorLog,
		peekDeferredToolCall,
		persistMessageFiles,
		persistRunState,
		proxyRovoAppChatRequest,
		reconcileOrphanedThread,
		requireRuntimeAdmin,
		requireRuntimeSocketTokenRequester,
		rovoAppDocumentManager,
		rovoAppRunManager,
		rovoAppThreadManager,
		rovoAppUploadManager,
		rovoAppVoteManager,
		runtimePort,
		runtimeSocketTokenTtlMs,
		runAgentsRfpDemoJob,
		resetAgentsRfpDemo,
		saveAgentsRfpDemoState,
		handleAgentsRfpDemoTicketEvent,
		searchThreads,
		sendGatewayErrorResponse,
		setAgentMode,
		settleRun,
		streamChatViaRovo,
		waitForReady,
	} = dependencies;

	registerAiUtilitiesRoutes(app, {
		abortControllerFromRequest,
		generateAgentDataFlowText,
		generateSuggestedQuestions,
		generateTextViaGateway,
		sendGatewayErrorResponse,
	});

	registerVpkHtmlRoutes(app);

	registerDemosRoutes(app, {
		advanceAgentsRfpDemoProcessing,
		agentsRfpDemoStateManager,
		deleteAgentsRfpDemoThread,
		runAgentsRfpDemoJob,
		resetAgentsRfpDemo,
		saveAgentsRfpDemoState,
		handleAgentsRfpDemoTicketEvent,
	});

	// Before every chat route that names a thread: another caller's thread is 404.
	registerChatThreadOwnershipGuards(app, { generatedMediaOwnerStore, rovoAppThreadManager });

	registerChatSdkRoutes(app, {
		handleChatSdkRequest,
	});

	registerChatControlRoutes(app, {
		activeRequests,
		cancelActiveDeferredToolCallRecord,
		cancelChat,
		cancelPausedDeferredToolCallRecord,
		clearActiveDeferredToolCall,
		clearPlanSession,
		detachPausedRovoToolCall,
		logger,
		peekDeferredToolCall,
		rovoAppThreadManager,
		waitForReady,
	});

	registerAgentModeRoutes(app, {
		createRovoUnavailableError,
		getAgentMode,
		isRovoAvailable,
		logger,
		setAgentMode,
	});

	registerChatSkipQuestionRoutes(app, {
		buildQuestionCardSkipNotification,
		buildUserMessage,
		logger,
		streamChatViaRovo,
	});

	registerGenuiRoutes(app, {
		isRovoAvailable,
		logger,
	});

	registerMediaRoutes(app);

	registerBrowserWorkspacesRoutes(app, {
		appendRuntimeSocketToken,
		browserWorkspaceManager,
		getMirrorBrowser,
		isBrowserWorkspaceNotFoundError,
		requireRuntimeAdmin,
		runtimePort,
	});

	registerChromiumPreviewRoutes(app, {
		chromiumPreviewManager,
		requireRuntimeAdmin,
	});

	registerRovoChatProxyRoutes(app, {
		logger,
		proxyRovoAppChatRequest,
		sendGatewayErrorResponse,
	});

	registerRovoAppRoutes(app, {
		cancelChat,
		checkpointManager,
		clearPausedRovoToolCallsForThread,
		collectUploadIdsFromMessages,
		deleteThreadBrowserWorkspace,
		destroyMirrorBrowser,
		ensureThreadBrowserWorkspace,
		generatedFilesManager,
		generatedMediaOwnerStore,
		getThreadBrowserWorkspace,
		maybeMigratePersistedThreadBrowserScreenshots,
		persistMessageFiles,
		persistRunState,
		reconcileOrphanedThread,
		requireRuntimeAdmin,
		rovoAppDocumentManager,
		rovoAppRunManager,
		rovoAppThreadManager,
		rovoAppUploadManager,
		rovoAppVoteManager,
		searchThreads,
		settleRun,
	});

	registerOrchestratorRoutes(app, {
		orchestratorLog,
		requireRuntimeAdmin,
	});

	registerStatusRoutes(app, {
		buildRuntimeStatusSnapshot,
		buildLlmRoutingStatus,
		debugLog,
		debugMode,
		getAiGatewayConfigReport,
		getEnvVars,
		getRovoAvailability,
		hasGatewayUrlConfigured,
		isRovoAvailable,
	});



	registerPersonalGraphRoutes(app);


	registerRealtimeRoutes(app, {
		createRuntimeSocketToken,
		requireRuntimeSocketTokenRequester,
		runtimeSocketTokenTtlMs,
	});
}

module.exports = {
	createBackendApp,
	registerBackendAppRoutes,
};
