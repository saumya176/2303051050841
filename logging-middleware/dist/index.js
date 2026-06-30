"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Log = Log;
const LOG_API_URL = "http://4.224.186.213/evaluation-service/logs";
/**
 * Reusable logging function that makes an API call to the Test Server.
 * Can be used in both Backend (Node.js) and Frontend (Browser) environments.
 *
 * @param stack - The stack where the log originated ("backend" | "frontend")
 * @param level - The severity level of the log ("debug", "info", "warn", "error", "fatal")
 * @param pkg - The package/module where the log originated
 * @param message - Descriptive context about what happened
 * @param token - Optional authorization token for the protected route
 * @returns Promise<LogResponse | null>
 */
async function Log(stack, level, pkg, message, token) {
    // Enforce constraints as specified in the requirements
    if (stack === "frontend" && ["cache", "controller", "cron_job", "db", "domain", "handler", "repository", "route", "service"].includes(pkg)) {
        console.warn(`[Logging Middleware] Warning: Package '${pkg}' is meant for backend stack only.`);
    }
    const payload = {
        stack,
        level,
        package: pkg,
        message
    };
    try {
        const headers = {
            "Content-Type": "application/json"
        };
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }
        // Uses the native fetch API (available in browsers and Node.js 18+)
        const response = await fetch(LOG_API_URL, {
            method: "POST",
            headers,
            body: JSON.stringify(payload)
        });
        if (!response.ok) {
            console.error(`[Logging Middleware] Failed to send log. Status: ${response.status}`);
            return null;
        }
        const data = await response.json();
        return data;
    }
    catch (error) {
        console.error(`[Logging Middleware] Network error while sending log:`, error);
        return null;
    }
}
