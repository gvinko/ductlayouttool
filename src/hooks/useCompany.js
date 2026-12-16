import { useSyncExternalStore } from 'react';
import { getCompany, onCompanyChange } from '@/lib/companyProfile';

export const useCompany = () => useSyncExternalStore(onCompanyChange, getCompany, getCompany);
