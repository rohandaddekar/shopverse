import { createLogger } from "@shopverse/logger";

// One logger for the whole service. Every line includes "service":"product-service".
export const logger = createLogger("product-service");
