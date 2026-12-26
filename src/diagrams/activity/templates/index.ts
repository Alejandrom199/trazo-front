import type { Template } from '@/core/model';
import { bookLoanTemplate } from './bookLoanTemplate';
import { documentApprovalTemplate } from './documentApprovalTemplate';
import { loginAttemptsTemplate } from './loginAttemptsTemplate';
import { loginTemplate } from './loginTemplate';
import { onlineOrderTemplate } from './onlineOrderTemplate';
import { parallelOnboardingTemplate } from './parallelOnboardingTemplate';
import { prepareShipmentTemplate } from './prepareShipmentTemplate';
import { processPaymentTemplate } from './processPaymentTemplate';
import { resilientFulfillmentTemplate } from './resilientFulfillmentTemplate';

/** Ordenadas de menor a mayor dificultad: así aparecen en la galería. */
export const activityTemplates: Template[] = [
  bookLoanTemplate,
  loginTemplate,
  loginAttemptsTemplate,
  onlineOrderTemplate,
  processPaymentTemplate,
  parallelOnboardingTemplate,
  prepareShipmentTemplate,
  documentApprovalTemplate,
  resilientFulfillmentTemplate,
];
