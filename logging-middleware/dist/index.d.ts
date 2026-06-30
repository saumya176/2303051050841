export type LogStack = "backend" | "frontend";
export type LogLevel = "debug" | "info" | "warn" | "error" | "fatal";
export type LogPackage = "cache" | "controller" | "cron_job" | "db" | "domain" | "handler" | "repository" | "route" | "service" | "style" | "auth" | "config" | "middleware" | "utils";
export interface LogResponse {
    logID: string;
    message: string;
}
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
export declare function Log(stack: LogStack, level: LogLevel, pkg: LogPackage, message: string, token?: string): Promise<LogResponse | null>;
