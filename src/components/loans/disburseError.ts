import { getApiError } from '@/pages/admin/shared/adminFormatters';

export function mapDisburseError(error: unknown) {
  if (typeof error === 'object' && error && 'response' in error) {
    const data = (error as { response?: { data?: { code?: string; error?: string } } }).response?.data;
    if (data?.code === 'LOAN_CHAIRPERSON_AUTHORIZATION_REQUIRED') {
      return 'Chairperson or Secretary must approve the loan before disbursement.';
    }
    if (data?.code === 'LOAN_TREASURER_VERIFICATION_REQUIRED') {
      return 'Treasurer must verify the loan before disbursement.';
    }
    if (data?.code === 'LOAN_MEMBER_ACKNOWLEDGEMENT_REQUIRED') {
      return 'Member must acknowledge the loan before disbursement.';
    }
    return data?.error ?? getApiError(error);
  }
  return getApiError(error);
}
